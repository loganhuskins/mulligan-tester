import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { metagameFormats, week } from "./formats.ts";
import { metagameSchema, type Metagame } from "./metagame.ts";

export type CachedMetagame = Metagame & { stale: boolean };

function readMetagame(dir: string, format: string, now: number) {
  try {
    const parsed = metagameSchema.safeParse(
      JSON.parse(readFileSync(join(dir, format + ".json"), "utf8")),
    );
    if (parsed.success && parsed.data.format === format) {
      const age = now - Date.parse(parsed.data.fetchedAt);
      return { ...parsed.data, stale: age >= week || age < 0 };
    }
  } catch {
    // An empty or damaged cache must never block a run.
  }
  return undefined;
}

export function availableMetagames(dir: string, now = Date.now()): CachedMetagame[] {
  return metagameFormats.flatMap((format) => readMetagame(dir, format, now) ?? []);
}

export function dueFormats(dir: string, now: number) {
  return metagameFormats.filter((format) => readMetagame(dir, format, now)?.stale ?? true);
}

export function storeMetagame(dir: string, snapshot: Metagame) {
  const valid = metagameSchema.parse(snapshot);
  if (!metagameFormats.includes(valid.format)) throw new Error("Unknown MTGDecks format");
  mkdirSync(dir, { recursive: true });
  const target = join(dir, valid.format + ".json");
  const temp = target + "." + process.pid + ".tmp";
  writeFileSync(temp, JSON.stringify(valid));
  renameSync(temp, target);
}
