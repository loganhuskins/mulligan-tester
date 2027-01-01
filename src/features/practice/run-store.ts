import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDatabase, type DatabaseConnection } from "../../lib/db";
import { runs } from "../../lib/schema";
import { setupSchema, handSchema, type Setup, type Hand } from "./engine";
import { choiceSchema, validateChoice, type Choice, type Run } from "./run";

type Failure = { ok: false; error: string };
type Created = { ok: true; id: number } | Failure;
const unavailable = { ok: false, error: "Could not save the run. Please retry." } as const;
const stale = { ok: false, error: "This run changed in another tab. Reload the page." } as const;

export function runStore() {
  return createRunStore(getDatabase());
}

export function createRunStore({ db }: DatabaseConnection) {
  function find(id: number): Run | undefined {
    const row = db.select().from(runs).where(eq(runs.id, id)).get();
    if (!row) return undefined;
    return {
      id: row.id,
      source: row.source,
      created: row.created,
      setup: setupSchema.parse(JSON.parse(row.setup)),
      hands: handSchema.array().parse(JSON.parse(row.hands)),
      choices: choiceSchema.array().parse(JSON.parse(row.choices)),
    };
  }

  function create(setup: Setup, hands: Hand[], source: number | null = null): Created {
    const now = Date.now();
    try {
      const row = db
        .insert(runs)
        .values({
          setup: JSON.stringify(setup),
          hands: JSON.stringify(hands),
          created: now,
          updated: now,
          source,
        })
        .returning({ id: runs.id })
        .get();
      return { ok: true, id: row.id };
    } catch {
      return unavailable;
    }
  }

  return {
    find,
    create,
    list() {
      return db
        .select({
          id: runs.id,
          updated: runs.updated,
          kept: runs.kept,
          name: sql<string>`json_extract(${runs.setup},'$.name')`,
          format: sql<string>`json_extract(${runs.setup},'$.format')`,
          seed: sql<string>`json_extract(${runs.setup},'$.seed')`,
          count: sql<number>`json_array_length(${runs.hands})`,
        })
        .from(runs)
        .orderBy(desc(runs.updated), desc(runs.id))
        .all();
    },
    replay(id: number): Created {
      const run = find(id);
      return run ? create(run.setup, run.hands, id) : { ok: false, error: "Run not found." };
    },
    decide(id: number, revision: number, choice: Choice): { ok: true } | Failure {
      const run = find(id);
      if (!run || run.choices.length !== revision) return stale;
      const error = validateChoice(run, choice);
      if (error) return { ok: false, error };
      const choices = [...run.choices, choice];
      try {
        // Compare and write in a single statement, even if another device made a call first.
        const result = db
          .update(runs)
          .set({
            choices: JSON.stringify(choices),
            revision: choices.length,
            updated: Date.now(),
            kept: choices.filter((c) => c.kind === "keep").length,
          })
          .where(and(eq(runs.id, id), eq(runs.revision, revision)))
          .run();
        return result.changes === 1 ? { ok: true } : stale;
      } catch {
        return unavailable;
      }
    },
  };
}

export const runId = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER);
