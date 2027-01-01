import { z } from "zod";

const deckSchema = z.object({
  name: z.string().trim().min(1).max(120),
  share: z.number().positive().max(100),
});

export const metagameSchema = z.object({
  format: z.string().trim().min(1).max(80),
  fetchedAt: z.iso.datetime(),
  decks: z
    .array(deckSchema)
    .min(1)
    .max(20)
    .refine(
      (rows) => new Set(rows.map((row) => row.name.toLowerCase())).size === rows.length,
      "Choose unique archetype names.",
    )
    .refine(
      (rows) => rows.reduce((total, row) => total + row.share, 0) <= 100.2 + 1e-10,
      "Metagame shares exceed 100.2%.",
    ),
});

export type Metagame = z.infer<typeof metagameSchema>;

// Sorted pairs allow either color order, such as UW and WU.
const guilds = new Map([
  ["uw", "azorius"],
  ["bu", "dimir"],
  ["br", "rakdos"],
  ["gr", "gruul"],
  ["gw", "selesnya"],
  ["bw", "orzhov"],
  ["ru", "izzet"],
  ["bg", "golgari"],
  ["rw", "boros"],
  ["gu", "simic"],
]);

function archetype(name: string) {
  const folded = name
    .toLowerCase()
    .normalize("NFKC")
    .replace(/^(?:4|four)[\s-]*(?:c|colou?rs?)\b/, "4color")
    .replace(/^[wubrg][\s/.-]*[wubrg]\b/, (pair) => {
      const colors = pair
        .replace(/[^wubrg]/g, "")
        .split("")
        .toSorted()
        .join("");
      return guilds.get(colors) ?? pair;
    });
  return folded.replace(/[^\p{L}\p{N}]/gu, "");
}

function uniqueAliases(names: string[]) {
  const matches = new Map<string, string | undefined>();
  for (const name of names) {
    const key = archetype(name);
    if (key) matches.set(key, matches.has(key) ? undefined : name);
  }
  return matches;
}

/** Keep raw shares in source order. Only the dealer scales them to the run length. */
export function matchedDecks(meta: Metagame, planNames: string[]): Metagame["decks"] {
  if (!planNames.length) return meta.decks;
  const exact = new Map(planNames.map((name) => [name.toLowerCase(), name]));
  const planAliases = uniqueAliases(planNames);
  const sourceAliases = uniqueAliases(meta.decks.map((deck) => deck.name));
  return meta.decks.flatMap((deck) => {
    const key = archetype(deck.name);
    const alias = sourceAliases.get(key) === deck.name ? planAliases.get(key) : undefined;
    const name = exact.get(deck.name.toLowerCase()) ?? alias;
    return name ? [{ name, share: deck.share }] : [];
  });
}
