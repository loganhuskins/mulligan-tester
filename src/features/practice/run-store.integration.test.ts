import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { expect, it } from "vitest";
import { openDatabase } from "../../lib/db";
import { createRunStore } from "./run-store";
import { currentOffer } from "./run";

const setup = {
  name: "Test",
  deck: "20 Forest\n20 Island",
  plan: "",
  matchups: "",
  count: 1,
  format: "Standard",
  position: "play",
  seed: "FROST",
} as const;
const cards = ["Forest", "Island", "Forest", "Island", "Forest", "Forest", "Island"];
const hand = {
  position: setup.position,
  matchup: "Burn",
  post: false,
  start: 7,
  draws: [cards, cards.toReversed(), cards, cards],
};

it("resumes a mulligan after a restart and replays the same offers without changing the first run", () => {
  const dir = mkdtempSync(join(tmpdir(), "mulligan-"));
  const path = join(dir, "app.db");
  let connection = openDatabase(path);
  try {
    migrate(connection.db, { migrationsFolder: "./drizzle" });
    const store = createRunStore(connection);
    const saved = store.create(setup, [hand]);
    expect(saved.ok).toBe(true);
    if (!saved.ok) return;
    const { id } = saved;
    const mull = { kind: "mulligan", note: "No early play" } as const;
    expect(store.decide(id, 0, mull).ok).toBe(true);
    expect(store.decide(id, 0, mull).ok).toBe(false);
    connection.sqlite.close();
    connection = openDatabase(path);
    const reopened = createRunStore(connection);
    const run = reopened.find(id);
    expect(run?.choices).toEqual([mull]);
    if (!run) return;
    expect(currentOffer(run)).toMatchObject({ index: 0, size: 6, cards: cards.toReversed() });
    const keep = { kind: "keep", note: "Better", bottom: [2] } as const;
    expect(reopened.decide(id, 1, { ...keep, bottom: [] }).ok).toBe(false);
    expect(reopened.decide(id, 1, { ...keep, bottom: [2] }).ok).toBe(true);
    expect(reopened.decide(id, 2, mull).ok).toBe(false);
    const replay = reopened.replay(id);
    expect(replay.ok).toBe(true);
    if (!replay.ok) return;
    expect(reopened.find(replay.id)).toMatchObject({
      hands: [hand],
      setup,
      choices: [],
      source: id,
    });
    expect(reopened.find(id)?.choices).toEqual([mull, keep]);
    expect(reopened.list().map((row) => row.kept)).toEqual([0, 1]);
  } finally {
    connection.sqlite.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
