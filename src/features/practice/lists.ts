import { z } from "zod";
import { front } from "./card-info.ts";

type Deck = { main: string[]; side: string[] };
type Failure = { ok: false; error: string };

const maxCards = 500;

const jsonPile = z
  .array(
    z.object({
      name: z
        .string()
        .trim()
        .min(1)
        .max(200)
        .regex(/^[^\r\n]+$/),
      count: z.int().min(1).max(maxCards),
    }),
  )
  .max(maxCards);

const jsonDeck = z.object({ main: jsonPile, sideboard: jsonPile.default([]) });

const toLine = ({ name, count }: z.infer<typeof jsonPile>[number]) => String(count) + " " + name;

function readJson(text: string) {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return undefined;
  }
  const parsed = jsonDeck.safeParse(value);
  if (!parsed.success) return undefined;
  return [...parsed.data.main.map(toLine), "Sideboard", ...parsed.data.sideboard.map(toLine)].join(
    "\n",
  );
}

function cardRow(line: string) {
  const match = /^(\d+)[x×]?\s+(.+)$/i.exec(line);
  const count = Number(match?.[1]);
  const name = match?.[2]?.replace(/\s+\([a-z\d]+\)\s+\S+(?:\s+\*F\*)?$/i, "").trim();
  if (!name || name.length > 200 || count < 1 || count > maxCards) return undefined;
  return { count, name };
}

function addCards(destination: string[], line: string, index: number): Failure | undefined {
  const row = cardRow(line.replace(/^sb:\s*/i, ""));
  if (!row)
    return { ok: false, error: "Deck line " + (index + 1) + " needs a quantity and card name." };
  if (destination.length + row.count > maxCards) {
    return { ok: false, error: "Use at most 500 cards per deck or sideboard." };
  }
  for (let n = 0; n < row.count; n++) destination.push(row.name);
  return undefined;
}

// A blank line starts the sideboard only in lists without an explicit sideboard marker.
function deckSection(line: string, blankStartsSide: boolean): keyof Deck | undefined {
  if (!line && blankStartsSide) return "side";
  if (/^(?:deck|main(?:board| deck)?)\s*:?$/i.test(line)) return "main";
  if (/^sideboard\s*:?$/i.test(line)) return "side";
  return undefined;
}

export function readDeck(text: string): ({ ok: true } & Deck) | Failure {
  const deck: Deck = { main: [], side: [] };
  const list = text.trimStart().startsWith("{") ? readJson(text) : text;
  if (list === undefined)
    return { ok: false, error: "Use a JSON main array with name and count for each card." };
  const explicitSide = /^[ \t]*(?:sideboard\b|sb:)/im.test(list);
  let target: keyof Deck = "main";
  for (const [index, raw] of list.trim().split(/\r?\n/u).entries()) {
    const line = raw.trim();
    const section = deckSection(line, deck.main.length > 0 && !explicitSide);
    if (section) {
      target = section;
      continue;
    }
    if (!line || /^(?:#|\/\/)/.test(line)) continue;
    const error = addCards(/^sb:/i.test(line) ? deck.side : deck[target], line, index);
    if (error) return error;
  }
  return { ok: true, ...deck };
}

export type Matchup = { name: string; play?: string[]; draw?: string[] };

type Section = { name: string; position: string; swaps: string[] };

function takeCopies(source: string[], name: string, count: number) {
  const key = front(name);
  const copies: string[] = [];
  for (let n = 0; n < count; n++) {
    const index = source.findIndex((c) => front(c) === key);
    if (index < 0) return undefined;
    copies.push(...source.splice(index, 1));
  }
  return copies;
}

function applySwaps(deck: Deck, section: Section): { ok: true; cards: string[] } | Failure {
  const main = deck.main.slice();
  const side = deck.side.slice();
  const additions: string[] = [];
  const { name, swaps } = section;
  for (const swap of swaps) {
    const card = cardRow(swap.slice(1).trim());
    if (!card) return { ok: false, error: name + " needs swaps like +2 Negate or -2 Shock." };
    const incoming = swap.startsWith("+");
    const copies = takeCopies(incoming ? side : main, card.name, card.count);
    if (!copies) {
      const location = incoming ? "sideboard" : "main deck";
      return {
        ok: false,
        error: name + " needs more copies of " + card.name + " in the " + location + ".",
      };
    }
    if (incoming) additions.push(...copies);
  }
  if (!swaps.length || main.length + additions.length !== deck.main.length) {
    return { ok: false, error: name + " needs equal numbers of cards in and out." };
  }
  return { ok: true, cards: main.concat(additions) };
}

function readHeading(line: string): { ok: true; section: Section } | Failure {
  const heading = line
    .replace(/^\[(.+)\]$/, "$1")
    .replace(/^vs\.?\s+/i, "")
    .replace(/:$/, "");
  const [name = "", position = "", extra] = heading.split("|").map((s) => s.trim());
  if (!name || name.length > 120 || extra !== undefined || !/^(play|draw)?$/i.test(position)) {
    return { ok: false, error: "Use [Matchup] or [Matchup | play] above each set of swaps." };
  }
  return { ok: true, section: { name, position: position.toLowerCase(), swaps: [] } };
}

function readSections(text: string): { ok: true; sections: Section[] } | Failure {
  const sections: Section[] = [];
  for (const raw of text.split(/\r?\n/u)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith("//")) continue;
    if (/^[-+−]/.test(line)) {
      let section = sections.at(-1);
      if (!section) {
        section = { name: "Unknown", position: "", swaps: [] };
        sections.push(section);
      }
      section.swaps.push(line.replace(/^−/, "-"));
      continue;
    }
    const heading = readHeading(line);
    if (!heading.ok) return heading;
    sections.push(heading.section);
    if (sections.length > 200) return { ok: false, error: "Use at most 200 sideboard sections." };
  }
  if (text.trim() && !sections.length)
    return { ok: false, error: "Add sideboard swaps or leave the plan blank." };
  return { ok: true, sections };
}

export function planNames(text: string) {
  const result = readSections(text);
  if (!result.ok) return [];
  return [...new Map(result.sections.map(({ name }) => [name.toLowerCase(), name])).values()];
}

export function readPlan(
  text: string,
  deck: Deck,
): { ok: true; plans: Map<string, Matchup> } | Failure {
  const parsed = readSections(text);
  if (!parsed.ok) return parsed;
  const { sections } = parsed;
  const plans = new Map<string, Matchup>();
  for (const section of sections) {
    const applied = applySwaps(deck, section);
    if (!applied.ok) return applied;
    const key = section.name.toLowerCase();
    const matchup = plans.get(key) ?? { name: section.name };
    for (const position of ["play", "draw"] as const) {
      if (section.position && section.position !== position) continue;
      if (matchup[position])
        return {
          ok: false,
          error: "Duplicate plan for " + section.name + " on the " + position + ".",
        };
      matchup[position] = applied.cards;
    }
    plans.set(key, matchup);
  }
  return { ok: true, plans };
}
