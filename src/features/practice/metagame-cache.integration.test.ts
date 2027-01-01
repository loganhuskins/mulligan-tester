import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { availableMetagames, storeMetagame, dueFormats } from "./metagame-cache";

it("keeps a good snapshot across restarts and failed refreshes, and refreshes it after seven days", () => {
  const dir = mkdtempSync(join(tmpdir(), "mulligan-meta-"));
  const fetchedAt = "2027-01-01T01:00:00.000Z";
  const good = { format: "Standard", fetchedAt, decks: [{ name: "Control", share: 12 }] };
  try {
    expect(availableMetagames(dir)).toEqual([]);
    storeMetagame(dir, good);
    expect(availableMetagames(dir, Date.parse(fetchedAt))).toEqual([{ ...good, stale: false }]);
    expect(dueFormats(dir, Date.parse("2027-01-08T00:59:59Z"))).not.toContain("Standard");
    expect(dueFormats(dir, Date.parse("2027-01-08T01:00:00Z"))).toContain("Standard");
    expect(dueFormats(dir, Date.parse(fetchedAt))).toContain("Modern");
    expect(() => storeMetagame(dir, { ...good, decks: [] })).toThrow();
    expect(availableMetagames(dir, Date.parse("2027-01-08T01:00:00Z"))).toEqual([
      { ...good, stale: true },
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
