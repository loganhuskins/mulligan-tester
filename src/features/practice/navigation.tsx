"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { CircleHelp, History, Plus, X } from "lucide-react";

export function Navigation() {
  const path = usePathname();
  const help = useRef<HTMLDialogElement>(null);
  return (
    <header className="nav">
      <div className="wrap bar">
        <Link className="brand" href="/">
          <span aria-hidden="true" />
          Mulligan
        </Link>
        <nav>
          <Link href="/" aria-current={path === "/" ? "page" : undefined}>
            <Plus />
            New run
          </Link>
          <Link href="/history" aria-current={path === "/history" ? "page" : undefined}>
            <History />
            History
          </Link>
          <button
            type="button"
            className="help"
            aria-label="Practice guide"
            onClick={() => help.current?.showModal()}
          >
            <CircleHelp />
          </button>
        </nav>
        <dialog ref={help} aria-labelledby="guide">
          <form method="dialog">
            <button aria-label="Close guide">
              <X />
            </button>
          </form>
          <h2 id="guide">Practice guide</h2>
          <h3>Decklist</h3>
          <p>
            Paste a count and name per line. Use a blank line or a Sideboard heading before the
            sideboard.
          </p>
          <h3>Sideboard plan</h3>
          <p>Give each matchup equal counts in and out. Use the same names as the list.</p>
          <pre>{"[Control]\n+2 Negate\n-2 Shock"}</pre>
          <p>
            For separate plans, use [Control | play] and [Control | draw]. Each group of three has
            one pre-board hand and two post-board hands.
          </p>
          <h3>Opponents</h3>
          <p>
            MTGDecks supplies 30-day shares each week. A plan limits the field to matched decks. If
            none match, each plan gets equal weight. Use Advanced options to set your own mix.
          </p>
          <h3>Decisions</h3>
          <p>
            Each mulligan deals seven again. Select the cards to bottom in order before you keep.
            Four is the minimum.
          </p>
          <h3>Review</h3>
          <p>Find a deck or seed in History. Replay it, or export a file for offline review.</p>
        </dialog>
      </div>
    </header>
  );
}
