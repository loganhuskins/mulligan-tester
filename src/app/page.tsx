import { Composer } from "@/features/practice/composer";
import { availableMetagames } from "@/features/practice/metagame-cache";
import { getConfig } from "@/lib/env";
import { runId, runStore } from "@/features/practice/run-store";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string }>;
}) {
  const from = runId.safeParse((await searchParams).from);
  const previous = from.success ? runStore().find(from.data) : undefined;
  return (
    <main className="wrap">
      <div className="hero">
        <div>
          <div className="eyebrow">
            <span />
            Opening hand practice
          </div>
          <h1>
            New run<span>.</span>
          </h1>
        </div>
      </div>
      <Composer
        key={previous?.id ?? 0}
        previous={previous?.setup}
        metagames={availableMetagames(getConfig().databasePath + ".metagame")}
      />
    </main>
  );
}
