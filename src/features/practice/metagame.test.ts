import { expect, it } from "vitest";
import { matchedDecks, metagameSchema } from "./metagame";

const meta = {
  format: "Standard",
  fetchedAt: "2027-01-01T21:15:00.000Z",
  decks: [
    { name: "Azorius Momo", share: 30 },
    { name: "4-Color Control", share: 10 },
    { name: "Gruul Aggro", share: 5 },
  ],
};

it("accepts one to twenty unique rows and allows rounding up to 100.2%", () => {
  const decks = Array.from({ length: 20 }, (_, i) => ({ name: "Deck " + i, share: 5.01 }));
  expect(metagameSchema.safeParse({ ...meta, decks }).success).toBe(true);
  for (const invalid of [
    { format: " " },
    { fetchedAt: "yesterday" },
    { fetchedAt: "2026-01-01T11:30:00" },
    { decks: [] },
    { decks: Array.from({ length: 21 }, (_, i) => ({ name: "Deck " + i, share: 1 })) },
    { decks: [{ name: "", share: 1 }] },
    { decks: [{ name: "A", share: 0 }] },
    { decks: [{ name: "B", share: -3 }] },
    {
      decks: [
        { name: "A", share: 71 },
        { name: "B", share: 29.21 },
      ],
    },
    {
      decks: [
        { name: "Red", share: 5 },
        { name: " red ", share: 3 },
      ],
    },
  ]) {
    expect(metagameSchema.safeParse({ ...meta, ...invalid }).success).toBe(false);
  }
});

it("matches only whole archetype names and keeps the plan's display spelling", () => {
  expect(matchedDecks(meta, [])).toEqual(meta.decks);
  expect(matchedDecks(meta, ["4c control", "U/W Momo", "Fires", "Aggro"])).toEqual([
    { name: "U/W Momo", share: 30 },
    { name: "4c control", share: 10 },
  ]);
  expect(matchedDecks(meta, ["RG-Aggro", "4 Color Control"])).toEqual([
    { name: "4 Color Control", share: 10 },
    { name: "RG-Aggro", share: 5 },
  ]);
  expect(matchedDecks(meta, ["Momo", "Gruul", "5c Control"])).toEqual([]);
});

it("prefers exact names and skips ambiguous aliases on either side", () => {
  expect(matchedDecks(meta, ["UW Momo", "azorius momo"])).toEqual([
    { name: "azorius momo", share: 30 },
  ]);
  expect(matchedDecks(meta, ["UW Momo", "WU Momo"])).toEqual([]);
  const ambiguous = { ...meta, decks: [...meta.decks, { name: "UW Momo", share: 7 }] };
  expect(matchedDecks(ambiguous, ["WU Momo"])).toEqual([]);
  expect(matchedDecks(ambiguous, ["UW Momo"])).toEqual([{ name: "UW Momo", share: 7 }]);
});
