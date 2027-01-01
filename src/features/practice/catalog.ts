import { existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { z } from "zod";
import { getConfig } from "../../lib/env";
import { front, infoSchema, type Catalog } from "./card-info";
import type { Hand } from "./engine";

let cached: Catalog | undefined;
export function loadCatalog(): Catalog {
  if (cached) return cached;
  const path = join(dirname(getConfig().databasePath), "cards.json");
  if (!existsSync(path)) return {};
  try {
    cached = z.record(z.string(), infoSchema).parse(JSON.parse(readFileSync(path, "utf8")));
  } catch {
    console.warn("Invalid card catalog. Cards will show names only.");
    cached = {};
  }
  return cached;
}

// A run only needs metadata for the cards in its offers.
export function runCatalog(hands: Hand[]): Catalog {
  const all = loadCatalog();
  const names = new Set(hands.flatMap((hand) => hand.draws.flat()).map(front));
  return Object.fromEntries(
    [...names].flatMap((name) => {
      const info = all[name];
      return Object.hasOwn(all, name) && info ? [[name, info]] : [];
    }),
  );
}
