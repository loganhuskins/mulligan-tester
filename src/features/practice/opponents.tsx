import { ChevronRight, ChartNoAxesColumn } from "lucide-react";
import { extractPlan, type Setup } from "./engine";
import { metagameFormats, metagameUrl } from "./formats";
import { planNames } from "./lists";
import { matchedDecks } from "./metagame";
import type { CachedMetagame } from "./metagame-cache";

function fallback(setup: Setup) {
  if (setup.order?.trim()) return "Manual order";
  if (setup.matchups.trim()) return "Custom mix";
  if (setup.plan.trim()) return "Sideboard plans · Equal weights";
  return metagameFormats.includes(setup.format) ? "No data · Unknown opponent" : "Unknown opponent";
}

export function Opponents({
  setup,
  metagame,
}: {
  setup: Setup;
  metagame: CachedMetagame | undefined;
}) {
  if (!metagame) return <p className="no-meta">Opponents · {fallback(setup)}</p>;
  const plans = planNames(extractPlan(setup.plan));
  const matches = matchedDecks(metagame, plans);
  const total = metagame.decks.length;
  const source = matches.length ? "MTGDecks" : "Plan · Equal weights";
  const description = plans.length
    ? matches.length + " of " + total + " matched"
    : "Top " + total + " · 30 days";
  return (
    <details className="opponents">
      <summary>
        <ChartNoAxesColumn aria-hidden />
        <span>{source}</span>
        <span className="meta-count">{description}</span>
        <ChevronRight aria-hidden />
      </summary>
      {metagame.stale && <p className="stale">Last saved data · Refresh overdue</p>}
      <div className="meta-info">
        <span>30-day share</span>
        <a href={metagameUrl(metagame.format)} target="_blank" rel="noreferrer">
          MTGDecks · {metagame.fetchedAt.slice(0, 10)}
        </a>
      </div>
      {!matches.length && <p className="hint">No plan names match. All plans have equal weight.</p>}
      <ol aria-label="Metagame shares">
        {(matches.length ? matches : metagame.decks).map(({ name, share }) => (
          <li key={name}>
            <span>{name}</span>
            <strong>{share}%</strong>
          </li>
        ))}
      </ol>
    </details>
  );
}
