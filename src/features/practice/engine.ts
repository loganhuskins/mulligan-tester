import { getCardInfo, type Catalog } from "./card-info.ts";
import { draw, schedule } from "./schedule.ts";
import { z } from "zod";
import { readDeck, readPlan } from "./lists.ts";
import { metagameSchema } from "./metagame.ts";

export function countCards(deck: string) {
  const cards = readDeck(deck);
  return cards.ok
    ? { mainCount: cards.main.length, sideCount: cards.side.length }
    : { mainCount: 0, sideCount: 0 };
}

export const setupSchema = z.object({
  name: z.string().max(120),
  format: z.string().max(80),
  deck: z.string().max(65_536),
  plan: z.string().max(65_536),
  count: z.int().min(1).max(100),
  position: z.enum(["mixed", "play", "draw"]),
  seed: z.string().max(120),
  balanced: z.boolean().optional(),
  order: z.string().max(16384).optional(),
  start: z.enum(["7", "6", "5", "4", "mixed"]).optional(),
  matchups: z.string().max(4096),
  metagame: metagameSchema.optional(),
});

export const handSchema = z.object({
  matchup: z.string().max(120),
  post: z.boolean(),
  start: z.int().min(4).max(7),
  position: z.enum(["play", "draw"]),
  draws: z.array(z.array(z.string().max(200)).length(7)).length(4),
});

export type Setup = z.infer<typeof setupSchema>;
export type Hand = z.infer<typeof handSchema>;

type Prepared =
  | { ok: false; error: string }
  | { ok: true; hands: Hand[]; mainCount: number; sideCount: number; matchups: string[] };

// Hash the seed with FNV-1a, then use Mulberry32. All arithmetic stays in 32-bit words.
function randomSource(seed: string) {
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function prepare(setup: Setup, catalog: Catalog = {}): Prepared {
  const parsed = setupSchema.safeParse(setup);
  if (!parsed.success)
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid run settings." };
  const cards = readDeck(setup.deck);
  if (!cards.ok) return cards;
  if (cards.main.length < 7) return { ok: false, error: "The main deck needs at least 7 cards." };
  const result = readPlan(setup.plan, cards);
  if (!result.ok) return result;
  const { plans } = result;
  const random = randomSource(setup.seed);
  const scheduled = schedule(parsed.data, plans, random);
  if (!scheduled.ok) return scheduled;
  const dealt = dealHands(
    scheduled.hands,
    cards.main,
    plans.size > 0,
    random,
    setup.balanced ? catalog : undefined,
  );
  if (!dealt.ok) return dealt;
  return {
    ok: true,
    hands: dealt.hands,
    mainCount: cards.main.length,
    sideCount: cards.side.length,
    matchups: scheduled.names,
  };
}

type ScheduledHands = Extract<ReturnType<typeof schedule>, { ok: true }>["hands"];

function dealOffers(deck: string[], random: () => number, catalog: Catalog | undefined) {
  const take = () => draw(deck, 7, random);
  if (!catalog) return { ok: true, draws: Array.from({ length: 4 }, take) } as const;
  const lands = new Set<string>();
  for (const name of new Set(deck)) {
    const info = getCardInfo(name, catalog);
    if (!info)
      return {
        ok: false,
        error: "No card type for " + name + ". Check the name or disable the land filter.",
      } as const;
    if (info.type.includes("Land")) lands.add(name);
  }
  const draws: string[][] = [];
  // Bound retries for extreme deck ratios. Never substitute a hand that fails the filter.
  for (let tries = 0; tries < 2000 && draws.length < 4; tries++) {
    const cards = take();
    const landCount = cards.filter((name) => lands.has(name)).length;
    if (landCount > 0 && landCount < 7) draws.push(cards);
  }
  if (draws.length < 4)
    return { ok: false, error: "The land filter needs both lands and spells." } as const;
  return { ok: true, draws } as const;
}

function preBoardIndex(offset: number, count: number, random: () => number) {
  const remaining = Math.min(3, count - offset);
  return remaining === 1 ? -1 : offset + Math.floor(random() * remaining);
}

function dealHands(
  slots: ScheduledHands,
  main: string[],
  hasPlan: boolean,
  random: () => number,
  catalog: Catalog | undefined,
) {
  const hands: Hand[] = [];
  let preIndex = 0;
  for (const [index, { matchup, position, start }] of slots.entries()) {
    if (start === undefined || position === undefined) throw new Error("Missing hand settings.");
    if (index % 3 === 0) preIndex = preBoardIndex(index, slots.length, random);
    const post = hasPlan && index !== preIndex;
    const deck = post ? matchup[position] : main;
    if (!deck)
      return { ok: false, error: matchup.name + " needs a plan on the " + position + "." } as const;
    const result = dealOffers(deck, random, catalog);
    if (!result.ok) return result;
    hands.push({
      matchup: matchup.name,
      post,
      position,
      start,
      draws: result.draws,
    });
  }
  return { ok: true, hands } as const;
}

function guideSwaps(lines: string[]) {
  let active = false;
  let sign = "";
  const swaps: string[] = [];
  for (const line of lines) {
    if (/^#{1,6}\s/.test(line)) {
      active = /^####\s+My Sideboard Plan$/i.test(line);
      sign = "";
      continue;
    }
    if (!active) continue;
    if (/^\*\*in\*\*$/i.test(line)) sign = "+";
    if (/^\*\*out\*\*$/i.test(line)) sign = "-";
    const row = /^[-*]\s+(\d+)[×x]?\s+(.+)$/i.exec(line);
    if (sign && row) swaps.push(sign + row[1] + " " + row[2]);
  }
  return swaps;
}

// Strip the rest of a deck guide in the browser before it enters a run or its export.
export function extractPlan(text: string): string {
  const clean = text.replace(/<!--[\s\S]*?-->/g, "");
  if (!/^[ \t]*#{2,6}\s+/m.test(clean)) {
    if (!/^[ \t]*(?:#|\/\/)/m.test(clean)) return clean;
    if (!/^[ \t]*\+\s*\d/m.test(clean)) return "";
    return clean
      .split(/\r?\n/)
      .filter((line) => !/^\s*(?:#|\/\/)/.test(line))
      .join("\n")
      .trim();
  }
  const parts: string[] = [];
  for (const section of clean.split(/(?=^[ \t]*#{1,2}[ \t]+)/m)) {
    const [heading = "", ...lines] = section.split(/\r?\n/).map((line) => line.trim());
    if (!/^##\s/.test(heading)) continue;
    const swaps = guideSwaps(lines);
    if (swaps.length) parts.push("[" + heading.slice(3).trim() + "]\n" + swaps.join("\n"));
  }
  return parts.join("\n\n");
}
