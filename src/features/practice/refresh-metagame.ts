import { setTimeout as pause } from "node:timers/promises";
import { dueFormats, storeMetagame } from "./metagame-cache.ts";
import { fetchMetagame } from "./mtgdecks.ts";

async function refresh(dir: string) {
  for (const format of dueFormats(dir, Date.now())) {
    try {
      const snapshot = await fetchMetagame(format);
      if (!snapshot) throw new Error("No valid 30-day table");
      storeMetagame(dir, snapshot);
      console.info("MTGDecks:", format, snapshot.decks.length, "archetypes", snapshot.fetchedAt);
    } catch (error) {
      console.warn(
        "MTGDecks:",
        format,
        "refresh failed.",
        error instanceof Error ? error.message : "Unknown error",
      );
    }
    await pause(2000);
  }
}

// Check on startup and hourly. Successful formats are left alone for seven days.
export function scheduleMetagameRefresh(dir: string) {
  const tick = () => {
    void refresh(dir)
      .catch((error: unknown) => console.warn("Metagame refresh failed", error))
      .finally(() => {
        setTimeout(tick, 60 * 60 * 1000).unref();
      });
  };
  tick();
}
