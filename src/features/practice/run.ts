import { z } from "zod";
import type { Setup, Hand } from "./engine";

const note = z.string().trim().max(1000);
export const choiceSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("keep"), bottom: z.array(z.int().min(0).max(6)).max(3), note }),
  z.object({ kind: z.literal("mulligan"), note }),
]);
export type Choice = z.infer<typeof choiceSchema>;
export type Run = {
  id: number;
  source: number | null;
  created: number;
  setup: Setup;
  hands: Hand[];
  choices: Choice[];
};

export type Offer = {
  index: number;
  size: number;
  cards: string[];
  hand: Hand;
  choice: Choice | undefined;
};

/** Only show real offers. A redraw belongs to the same hand and keeps its matchup. */
export function offers(run: Run): Offer[] {
  const result: Offer[] = [];
  for (const [index, hand] of run.hands.entries()) {
    for (let size = hand.start; size >= 4; size--) {
      const cards = hand.draws[7 - size];
      if (!cards) throw new Error("Missing offer");
      const choice = run.choices[result.length];
      result.push({ index, hand, size, cards, choice });
      if (!choice) return result;
      if (choice.kind === "keep") break;
    }
  }
  return result;
}

export function currentOffer(run: Run) {
  const last = offers(run).at(-1);
  return last?.choice ? undefined : last;
}

export function validateChoice(run: Run, choice: Choice) {
  const offer = currentOffer(run);
  if (!offer) return "This run is complete.";
  if (choice.kind === "mulligan") return offer.size === 4 ? "Keep four cards." : undefined;
  if (
    choice.bottom.length !== 7 - offer.size ||
    new Set(choice.bottom).size !== choice.bottom.length
  ) {
    return "Select exactly " + (7 - offer.size) + " cards to bottom.";
  }
  return undefined;
}

export function handNumber(index: number) {
  return String(index + 1).padStart(2, "0");
}
