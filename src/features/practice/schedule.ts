import type { Matchup } from "./lists.ts";
import type { Hand, Setup } from "./engine.ts";
import { matchedDecks, type Metagame } from "./metagame.ts";

type Failure = { ok: false; error: string };
type Opponents = Map<string, Matchup>;
type Slot = { matchup: Matchup; position: Setup["position"]; start: Setup["start"] };
type Schedule = { ok: true; slots: Slot[]; names: string[] } | Failure;

function lines(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function findMatchup(name: string, plans: Opponents): Matchup | undefined {
  if (!name || name.length > 120) return undefined;
  return plans.size ? plans.get(name.toLowerCase()) : { name };
}

function ordered(setup: Setup, plans: Opponents, order: string[]): Schedule {
  if (order.length > 100) return { ok: false, error: "Use at most 100 hands in the order." };
  const slots: Slot[] = [];
  for (const [index, line] of order.entries()) {
    const [name = "", pos = "", size = "", extra] = line.split("|").map((part) => part.trim());
    const matchup = findMatchup(name, plans);
    if (!matchup)
      return { ok: false, error: "Check the matchup on order line " + (index + 1) + "." };
    const position = pos.toLowerCase() || setup.position;
    const start = size || setup.start || "7";
    if (
      extra !== undefined ||
      !(position === "mixed" || position === "play" || position === "draw") ||
      !(start === "mixed" || start === "4" || start === "5" || start === "6" || start === "7")
    ) {
      return {
        ok: false,
        error:
          "Order line " + (index + 1) + " needs a matchup, play or draw, and a size from 4 to 7.",
      };
    }
    slots.push({ matchup, position, start });
  }
  return { ok: true, slots, names: [...new Set(slots.map((slot) => slot.matchup.name))] };
}

export function draw<T>(source: T[], count: number, random: () => number) {
  const pool = source.slice();
  return Array.from({ length: count }, () => {
    const [chosen] = pool.splice(Math.floor(random() * pool.length), 1);
    if (chosen === undefined) throw new Error("Cannot sample more values than the pool contains.");
    return chosen;
  });
}

// Largest remainders keep the run length exact. Shuffle first to break ties by seed.
function allocate<T>(entries: [T, number][], count: number, random: () => number) {
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  const quotas = draw(entries, entries.length, random).map(([value, weight]) => {
    const exact = (count * weight) / total;
    return { value, n: Math.floor(exact), fraction: exact % 1 };
  });
  const spare = count - quotas.reduce((sum, q) => sum + q.n, 0);
  const pool = quotas
    .toSorted((a, b) => b.fraction - a.fraction)
    .flatMap(({ value, n }, i) => Array.from({ length: n + Number(i < spare) }, () => value));
  return draw(pool, count, random);
}

function weightedMatchup(
  line: string,
  plans: Opponents,
): { ok: true; matchup: Matchup; weight: number } | Failure {
  const suffix = /\s+(\d+(?:\.\d+)?)%$/.exec(line);
  const name = suffix ? line.slice(0, suffix.index) : line;
  const weight = suffix ? Number(suffix[1]) : 0;
  if (name.includes("%") || (suffix && !(weight > 0 && weight <= 100))) {
    return { ok: false, error: "Use positive percentages like Burn 30%." };
  }
  const matchup = findMatchup(name, plans);
  if (!matchup) return { ok: false, error: "Check the matchup name and plan for " + name + "." };
  return { ok: true, matchup, weight };
}

function readMix(
  names: string[],
  plans: Opponents,
): { ok: true; entries: [Matchup, number][] } | Failure {
  const entries: [Matchup, number][] = [];
  const seen = new Set<string>();
  let assigned = 0;
  let open = 0;
  for (const line of names) {
    const parsed = weightedMatchup(line, plans);
    if (!parsed.ok) return parsed;
    const { matchup, weight } = parsed;
    const key = matchup.name.toLowerCase();
    if (seen.has(key)) return { ok: false, error: "Duplicate matchup " + matchup.name + "." };
    entries.push([matchup, weight]);
    seen.add(key);
    assigned += weight;
    if (!weight) open++;
  }
  if (open ? assigned >= 100 : Math.abs(assigned - 100) > 1e-8) {
    return {
      ok: false,
      error: "Matchup percentages must total 100%. Leave some blank to split the rest.",
    };
  }
  for (const entry of entries) {
    if (!entry[1]) entry[1] = (100 - assigned) / open;
  }
  return { ok: true, entries };
}

// Place one point per hand at equal intervals with a single random offset.
// Short runs can include small archetypes, with at most one hand of rounding error per deck.
function sample(decks: Metagame["decks"], count: number, random: () => number) {
  const total = decks.reduce((sum, deck) => sum + deck.share, 0);
  const offset = random();
  const pool: string[] = [];
  let cumulative = 0;
  for (const { name, share } of decks) {
    cumulative += share;
    const boundary = (cumulative / total) * count;
    while (pool.length + offset < boundary) pool.push(name);
  }
  return draw(pool, count, random);
}

function automatic(setup: Setup, plans: Opponents, random: () => number): Schedule {
  const names = lines(setup.matchups);
  const planNames = Array.from(plans.values(), (plan) => plan.name);
  const decks =
    !names.length && setup.metagame?.format === setup.format
      ? matchedDecks(setup.metagame, planNames)
      : [];
  if (decks.length) {
    const slots = sample(decks, setup.count, random).map((name) => ({
      matchup: plans.get(name.toLowerCase()) ?? { name },
      position: setup.position,
      start: setup.start,
    }));
    return { ok: true, slots, names: decks.map((deck) => deck.name) };
  }
  if (!names.length) {
    names.push(...planNames);
    if (!names.length) names.push("Unknown");
  }
  const mix = readMix(names, plans);
  if (!mix.ok) return mix;
  const { entries } = mix;
  const slots = allocate(entries, setup.count, random).map((matchup) => ({
    matchup,
    position: setup.position,
    start: setup.start,
  }));
  return { ok: true, slots, names: entries.map(([matchup]) => matchup.name) };
}

export function schedule(setup: Setup, plans: Opponents, random: () => number) {
  const order = lines(setup.order ?? "");
  const result = order.length ? ordered(setup, plans, order) : automatic(setup, plans, random);
  if (!result.ok) return result;
  const { slots } = result;
  const positions = allocate<Hand["position"]>(
    [
      ["play", 1],
      ["draw", 1],
    ],
    slots.filter((s) => s.position === "mixed").length,
    random,
  );
  const sizes = allocate(
    [
      [7, 60],
      [6, 30],
      [5, 8],
      [4, 2],
    ],
    slots.filter((s) => s.start === "mixed").length,
    random,
  );
  const hands = slots.map(({ matchup, position, start }) => ({
    matchup,
    position: position === "mixed" ? positions.pop() : position,
    start: start === "mixed" ? sizes.pop() : Number(start ?? "7"),
  }));
  return { ok: true, hands, names: result.names } as const;
}
