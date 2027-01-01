import { expect, it } from "vitest";
import { countCards, extractPlan, handSchema, prepare, setupSchema, type Setup } from "./engine";

it("counts the main deck and sideboard from text exports and incomplete lists", () => {
  for (const deck of [
    "Deck\r\n3 Forest (DMU) 123\r\n4x Swamp\r\n\r\nSideboard\r\n1 Duress",
    "Mainboard\n3 Forest\n4 Swamp\nSB: 1 Duress",
    "3 Forest\n4 Swamp\n\n1 Duress",
  ]) {
    expect(countCards(deck)).toEqual({ mainCount: 7, sideCount: 1 });
  }
  expect(countCards("2 Forest")).toEqual({ mainCount: 2, sideCount: 0 });
  expect(countCards("2 Forest\nnot a card row")).toEqual({ mainCount: 0, sideCount: 0 });
});

const defaults: Setup = {
  name: "",
  format: "",
  deck: "4 Forest (DMU) 123\n3 Swamp\n\n1 Duress",
  plan: "",
  matchups: "",
  count: 6,
  position: "mixed",
  seed: "winter",
};

function deal(changes: Partial<Setup> = {}) {
  const result = prepare({ ...defaults, ...changes });
  if (!result.ok) throw new Error(result.error);
  return result;
}

function rejection(changes: Partial<Setup>) {
  const result = prepare({ ...defaults, ...changes });
  if (result.ok) throw new Error("Expected an invalid setup.");
  return result.error;
}

it("deals four fresh sevens without sideboard cards for each pre-board hand", () => {
  const run = deal();
  expect(run).toMatchObject({ mainCount: 7, sideCount: 1, matchups: ["Unknown"] });
  expect(run.hands).toHaveLength(6);
  expect(run.hands.filter((hand) => hand.position === "play")).toHaveLength(3);
  for (const hand of run.hands) {
    expect(handSchema.parse(hand)).toMatchObject({ matchup: "Unknown", post: false });
    expect(hand.draws).toHaveLength(4);
    for (const draw of hand.draws) {
      expect(draw.toSorted()).toEqual([
        "Forest",
        "Forest",
        "Forest",
        "Forest",
        "Swamp",
        "Swamp",
        "Swamp",
      ]);
    }
  }
  expect(deal()).toEqual(run);
  expect(deal({ seed: "summer" }).hands.map((h) => h.draws)).not.toEqual(
    run.hands.map((h) => h.draws),
  );
});

it("accepts blank optional fields, refuses invalid inputs and caps the work per run", () => {
  expect(setupSchema.safeParse({ ...defaults, seed: "" }).success).toBe(true);
  for (const change of [
    { deck: "6 Forest" },
    { deck: "7 Swamp\n0 Island" },
    { deck: "7x" },
    { deck: "501 Shock" },
    { count: 0 },
    { count: 101 },
    { count: 0.5 },
  ]) {
    expect(rejection(change)).toBeTruthy();
  }
});

it.each([
  "[Burn]\n+1 Duress\n-1 Swamp",
  "vs Burn\n-1 swamp\n+1 duress",
  "Burn:\n+1 Duress\n-1 Swamp",
  "Burn\n+1 Duress\n-1 Swamp",
])("rebuilds the post-board list for %s and deals one pre per three hands", (plan) => {
  const run = deal({ plan, count: 8 });
  expect(run.matchups).toEqual(["Burn"]);
  expect(run.hands.filter((h) => !h.post)).toHaveLength(3);
  for (let i = 0; i < 8; i += 3)
    expect(run.hands.slice(i, i + 3).filter((h) => !h.post)).toHaveLength(1);
  for (const hand of run.hands) {
    for (const draw of hand.draws) {
      expect(draw.filter((card) => card === "Duress")).toHaveLength(hand.post ? 1 : 0);
      expect(draw.filter((card) => card === "Swamp")).toHaveLength(hand.post ? 2 : 3);
    }
  }
});

it("applies swaps without a matchup heading to Unknown", () => {
  expect(deal({ plan: "+1 Duress\n-1 Swamp" }).matchups).toEqual(["Unknown"]);
});

it.each([
  ["+1 Duress", /balance|equal/i],
  ["+2 Duress\n-2 Swamp", /Duress/],
  ["+1 Duress\n+1 Duress\n-2 Swamp", /Duress/],
  ["+1 Shock\n-1 Swamp", /Shock/],
  ["+1 Duress\n-1 Shock", /Shock/],
  ["+1 Duress\n-1 Duress", /Duress/],
  ["[Burn]\n-1 Swamp\n+1 Duress\n[Burn]\n+1 Duress\n-1 Forest", /Burn/],
  ["[Burn]\n-1 Swamp\n+1 Duress\n[Control]", /Control/],
])("rejects impossible swaps in %s", (plan, error) => {
  expect(rejection({ plan })).toMatch(error);
});

const plan = "[Burn]\n+1 Duress\n-1 Swamp\n[Control]\n+1 Duress\n-1 Forest";

it("apportions a matchup mix across the run and applies the right swaps", () => {
  const run = deal({
    plan,
    count: 10,
    matchups: "burn 30%\nControl 70%",
    position: "draw",
    start: "6",
  });
  expect(run.matchups).toEqual(["Burn", "Control"]);
  expect(run.hands.filter((h) => h.matchup === "Burn")).toHaveLength(3);
  expect(run.hands.filter((h) => h.matchup === "Control")).toHaveLength(7);
  for (const hand of run.hands) {
    expect(hand.position).toBe("draw");
    expect(hand.start).toBe(6);
    for (const draw of hand.draws) {
      expect(draw.filter((c) => c === "Forest")).toHaveLength(
        hand.post && hand.matchup === "Control" ? 3 : 4,
      );
    }
  }
  const even = deal({ plan });
  expect(even.hands.filter((h) => h.matchup === "Burn")).toHaveLength(3);
  const custom = deal({ matchups: "Aggro\nCombo" });
  expect(custom.hands.filter((h) => h.matchup === "Aggro")).toHaveLength(3);
  expect(custom.hands.every((h) => !h.post)).toBe(true);
});

it("honors play and draw swaps for a manually ordered run", () => {
  const run = deal({
    plan: plan.replace("Burn", "Tempo | play").replace("Control", "Tempo | draw"),
    order:
      "Tempo | draw | 4\nTempo | play | 7\nTempo | play | 6\nTempo | draw | 5\nTempo | draw | 6\nTempo | play | 5\nTempo | draw | 6",
  });
  expect(run.hands.map((h) => [h.position, h.start])).toEqual([
    ["draw", 4],
    ["play", 7],
    ["play", 6],
    ["draw", 5],
    ["draw", 6],
    ["play", 5],
    ["draw", 6],
  ]);
  expect(run.hands.filter((h) => !h.post)).toHaveLength(2);
  for (const hand of run.hands.filter((h) => h.post)) {
    for (const draw of hand.draws) {
      expect(draw.filter((c) => c === "Forest")).toHaveLength(hand.position === "play" ? 4 : 3);
    }
  }
});

it("uses the requested mix of hand sizes", () => {
  const run = deal({ count: 100, start: "mixed" });
  expect([7, 6, 5, 4].map((size) => run.hands.filter((h) => h.start === size).length)).toEqual([
    60, 30, 8, 2,
  ]);
});

it.each([
  { matchups: "Unknown" },
  { matchups: "Burn\nBurn" },
  { matchups: "Burn 101%" },
  { matchups: "Burn 0%" },
  { matchups: "Burn 80%\nControl 50%" },
  { order: "Unknown | play | 6" },
  { order: "Burn | jump | 7" },
  { order: "Burn | play | 2" },
  { order: "Burn | draw | 5 | extra" },
  { order: "Burn\n".repeat(101) },
  { plan: "[Burn | draw]\n+1 Duress\n-1 Swamp", position: "play" as const },
])("reports invalid matchup settings for %j", (change) => {
  expect(rejection({ plan, ...change })).toBeTruthy();
});

it("keeps only matchup names and sideboard swaps from Markdown deck guides", () => {
  const guide = `# Private guide
## Burn
### Pre-board
- 5× Secret
#### My Sideboard Plan

**In**
- 1× Duress

**Out**
- 1× Swamp
<!-- private note -->
#### Notes
- 2× Secret
## Empty
#### My Sideboard Plan
**In**
-
**Out**
-
## Control
#### My Sideboard Plan
**In**
- 1x Duress
**Out**
- 1 Forest
### Other
**Out**
- 3× Secret`;
  expect(extractPlan(guide)).toBe(plan.replace("\n[Control]", "\n\n[Control]"));
  expect(deal({ plan: extractPlan(guide) }).matchups).toEqual(["Burn", "Control"]);
  expect(extractPlan(plan)).toBe(plan);
  expect(extractPlan("## Burn\n#### My Sideboard Plan\n**In**\n- \n**Out**\n- ")).toBe("");
  expect(extractPlan("# Private guide\n## No swaps")).toBe("");
});

it("reads a bounded JSON decklist and applies sideboard swaps", () => {
  const main = [
    { name: "Forest", count: 4 },
    { name: "Swamp", count: 3 },
  ];
  const deck = JSON.stringify({ main, sideboard: [{ name: "Duress", count: 1 }] });
  expect(countCards(deck)).toEqual({ mainCount: 7, sideCount: 1 });
  expect(deal({ deck, plan })).toEqual(deal({ plan }));
  expect(deal({ deck: JSON.stringify({ main }) }).sideCount).toBe(0);
  for (const invalid of [
    "{",
    "{}",
    JSON.stringify({ main: [{ name: "X\nSB: 5 Y", count: 7 }] }),
    JSON.stringify({ main: [{ name: "A", count: 7.2 }] }),
  ]) {
    expect(rejection({ deck: invalid })).toMatch(/JSON/);
  }
});

it("matches front names and apostrophes in swaps but keeps the deck's display name", () => {
  const run = deal({
    deck: "6 Forest\n1 Pilgrim's Gate // Broken Gate\n\n1 Campfire // Ashes",
    plan: "[Mirror]\n+1 Campfire\n-1 Pilgrim’s Gate",
    count: 1,
  });
  expect(run.hands[0]?.draws[0]).toContain("Campfire // Ashes");
});

it("accepts a plain plan with single-hash comments without retaining them", () => {
  const input = "# Private note\n[Burn]\n+1 Duress\n  # Extra context\n-1 Swamp";
  expect(extractPlan(input)).toBe("[Burn]\n+1 Duress\n-1 Swamp");
  expect(deal({ plan: extractPlan(input) }).matchups).toEqual(["Burn"]);
  expect(extractPlan("# Private guide\nDraft notes")).toBe("");
});

it.each(["// Private", "#private"])(
  "removes standalone %s comments from shared plans",
  (comment) => {
    const input = "[Burn]\n+1 Duress\n" + comment + "\n-1 Swamp";
    expect(extractPlan(input)).toBe("[Burn]\n+1 Duress\n-1 Swamp");
  },
);

const catalog = {
  forest: { type: "Basic Land", cost: "", colors: "G" },
  elf: { type: "Creature", cost: "{G}", colors: "G" },
};
it("optionally skips all-land and landless offers, including redraws", () => {
  const setup = { ...defaults, deck: "30 Forest\n1 Elf", balanced: true, count: 6 };
  const result = prepare(setup, catalog);
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(result.hands.flatMap((h) => h.draws).every((cards) => cards.includes("Elf"))).toBe(true);
  expect(prepare(setup, catalog)).toEqual(result);
});
it("reports missing classifications or an impossible land filter", () => {
  expect(prepare({ ...defaults, deck: "10 Forest", balanced: true }, catalog)).toMatchObject({
    ok: false,
  });
  expect(
    prepare({ ...defaults, deck: "10 Forest\n2 Unknown", balanced: true }, catalog),
  ).toMatchObject({ ok: false });
});

const metagame = {
  format: "Standard",
  fetchedAt: "2026-12-28T02:00:00Z",
  decks: [
    { name: "Burn", share: 30 },
    { name: "Control", share: 10 },
    { name: "Combo", share: 20 },
  ],
};

it("normalizes the snapshot to fill a repeatable run without an unknown remainder", () => {
  const settings = { format: "Standard", count: 12, metagame };
  const run = deal(settings);
  expect(run.matchups).toEqual(["Burn", "Control", "Combo"]);
  expect(run.hands.filter((h) => h.matchup === "Burn")).toHaveLength(6);
  expect(run.hands.filter((h) => h.matchup === "Control")).toHaveLength(2);
  expect(run.hands.filter((h) => h.matchup === "Combo")).toHaveLength(4);
  expect(deal(settings)).toEqual(run);
  expect(setupSchema.parse({ ...defaults, ...settings })).toMatchObject({ metagame });
});

it("renormalizes the matched plans, uses their names and applies their own swaps", () => {
  const settings = {
    format: "Standard",
    count: 12,
    metagame,
    plan: plan.replace("Burn", "burn") + "\n[Other]\n+1 Duress\n-1 Swamp",
  };
  const run = deal(settings);
  expect(run.matchups).toEqual(["burn", "Control"]);
  expect(run.hands.filter((h) => h.matchup === "burn")).toHaveLength(9);
  expect(run.hands.filter((h) => h.matchup === "Control")).toHaveLength(3);
  expect(run.hands.filter((h) => h.post)).toHaveLength(8);
  for (const hand of run.hands.filter((h) => h.post)) {
    expect(hand.draws[0]?.filter((card) => card === "Forest")).toHaveLength(
      hand.matchup === "burn" ? 4 : 3,
    );
  }
});

it("keeps the previous deal for custom weights, manual order, other formats or no matches", () => {
  for (const override of [
    { matchups: "Burn 50%\nMill 50%" },
    { order: "Aggro | draw | 6\nBurn | play | 7", matchups: "invalid 200%" },
    { format: "Modern" },
    { plan: plan.replace("Burn", "Tempo").replace("Control", "Mirror") },
  ]) {
    const settings = { format: "Standard", ...override };
    expect(deal({ ...settings, metagame })).toEqual(deal(settings));
  }
});

it("gives rare archetypes a turn over short runs with bounded rounding per deck", () => {
  const decks = Array.from({ length: 20 }, (_, index) => ({
    name: "Deck " + index,
    share: (20 - index) / 3,
  }));
  const seen = new Set<string>();
  const total = decks.reduce((sum, d) => sum + d.share, 0);
  for (let seed = 0; seed < 100; seed++) {
    const run = deal({
      format: "Standard",
      count: 12,
      seed: String(seed),
      metagame: { ...metagame, decks },
    });
    expect(run.hands).toHaveLength(12);
    for (const hand of run.hands) seen.add(hand.matchup);
    for (const { name, share } of decks) {
      const count = run.hands.filter((h) => h.matchup === name).length;
      expect(Math.abs(count - (12 * share) / total)).toBeLessThan(1);
    }
  }
  expect(seen.size).toBe(20);
});
