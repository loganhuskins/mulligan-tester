"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { extractPlan, prepare, setupSchema } from "./engine";
import { loadCatalog } from "./catalog";
import { choiceSchema } from "./run";
import { runId, runStore } from "./run-store";

function openRun(result: ReturnType<ReturnType<typeof runStore>["create"]>) {
  if (!result.ok) return result.error;
  revalidatePath("/history");
  return redirect("/run/" + result.id);
}

const startSchema = z.object({
  setup: setupSchema,
  selected: z.array(z.int().nonnegative().max(99)).min(1).max(100).optional(),
});

export async function previewRun(input: unknown) {
  const parsed = setupSchema.safeParse(input);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your settings." } as const;
  return prepare(parsed.data, loadCatalog());
}

export async function startRun(input: unknown) {
  const parsed = startSchema.safeParse(input);
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Check your settings.";
  const { setup, selected } = parsed.data;
  setup.seed = setup.seed.trim() || randomBytes(5).toString("hex").toUpperCase();
  setup.name = setup.name.trim() || setup.format + " practice";
  const plan = extractPlan(setup.plan);
  if (setup.plan.trim() && !plan.trim()) return "No sideboard swaps found.";
  setup.plan = plan;
  const result = prepare(setup, loadCatalog());
  if (!result.ok) return result.error;
  const hands = selected ? result.hands.filter((_, i) => selected.includes(i)) : result.hands;
  if (selected && hands.length !== selected.length) return "Check your hand selection.";
  if (plan.trim() && hands.filter((h) => !h.post).length !== Math.round(hands.length / 3)) {
    return "Select one pre-board hand for every two post-board hands.";
  }
  return openRun(runStore().create({ ...setup, count: result.hands.length }, hands));
}

export async function replayRun(id: unknown) {
  const parsed = runId.safeParse(id);
  if (!parsed.success) return "Run not found.";
  return openRun(runStore().replay(parsed.data));
}

const decisionSchema = z.object({
  id: runId,
  revision: z.int().nonnegative(),
  choice: choiceSchema,
});
export async function recordChoice(input: unknown) {
  const parsed = decisionSchema.safeParse(input);
  if (!parsed.success) return "Check your decision.";
  const { id, revision, choice } = parsed.data;
  const result = runStore().decide(id, revision, choice);
  if (!result.ok) return result.error;
  revalidatePath("/run/" + id);
  revalidatePath("/history");
  return "";
}
