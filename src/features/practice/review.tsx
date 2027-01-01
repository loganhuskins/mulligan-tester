"use client";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Download, Printer, Repeat2, Play, CopyPlus } from "lucide-react";
import { replayRun } from "./actions";
import { handNumber, offers, type Run, type Choice, type Offer } from "./run";
import { Card } from "./card";
import type { Catalog } from "./card-info";
import { readDeck } from "./lists";
import { downloadReview } from "./download";
import { sheetStyles } from "./sheet-styles";

function Verdict({ offer }: { offer: Offer }) {
  const { choice, cards, size } = offer;
  if (!choice) return <span>Undecided</span>;
  if (choice.kind === "mulligan") return <b className="red">Mulligan</b>;
  return (
    <>
      <b>Keep {size}</b>
      {choice.bottom.length > 0 && (
        <span>
          Bottom {choice.bottom.length} · {choice.bottom.map((i) => cards[i]).join(" → ")}
        </span>
      )}
    </>
  );
}

function lines(cards: string[]) {
  const counts = new Map<string, number>();
  for (const card of cards) counts.set(card, (counts.get(card) ?? 0) + 1);
  return [...counts].map(([card, n]) => String(n) + " " + card).join("\n");
}

function List({ run }: { run: Run }) {
  const { setup } = run;
  const deck = readDeck(setup.deck);
  return (
    <div className="lists">
      <section>
        <h3>Decklist{deck.ok ? " · " + deck.main.length : ""}</h3>
        <pre>{deck.ok ? lines(deck.main) : setup.deck}</pre>
      </section>
      {deck.ok && deck.side.length > 0 && (
        <section>
          <h3>Sideboard · {deck.side.length}</h3>
          <pre>{lines(deck.side)}</pre>
        </section>
      )}
      <section>
        <h3>Sideboard plan</h3>
        <pre>{setup.plan || "Pre-board only"}</pre>
      </section>
    </div>
  );
}

type Props = { run: Run; catalog: Catalog; prior: Choice[] | undefined };

export function Review({ run, catalog, prior }: Props) {
  const sheet = useRef<HTMLDivElement>(null);
  const [busy, begin] = useTransition();
  const [error, setError] = useState("");
  const [compare, setCompare] = useState(false);
  const seen = offers(run);
  const previous = prior ? offers({ ...run, choices: prior }) : [];
  const kept = run.choices.filter((c) => c.kind === "keep").length;
  const complete = kept === run.hands.length;
  const decisions = run.choices.length;
  const firstKeeps = seen.filter(
    (o) => o.choice?.kind === "keep" && o.size === o.hand.start,
  ).length;
  const { setup } = run;
  function save() {
    const el = sheet.current;
    if (!el) return;
    begin(async () => {
      try {
        await downloadReview(el, run.id);
      } catch {
        setError("Export failed. Use Print / PDF to save a copy.");
      }
    });
  }
  return (
    <main className="wrap review">
      <style>{sheetStyles}</style>
      <div className="row review-tools">
        <h1>Run review</h1>
        <div className="actions">
          {!complete && (
            <Link className="outline" href={"/run/" + run.id}>
              <Play />
              Resume
            </Link>
          )}
          <button type="button" className="outline" onClick={() => window.print()}>
            <Printer />
            Print / PDF
          </button>
          <button type="button" className="primary" onClick={save} disabled={busy}>
            <Download />
            Export review
          </button>
        </div>
      </div>
      <div className="row review-tools">
        <div className="actions">
          <button
            className="link"
            type="button"
            disabled={busy}
            onClick={() => begin(async () => setError(await replayRun(run.id)))}
          >
            <Repeat2 />
            Replay seed
          </button>
          <Link className="link" href={"/?from=" + run.id}>
            <CopyPlus />
            Reuse list
          </Link>
        </div>
        {prior && (
          <label className="tick">
            <input
              type="checkbox"
              checked={compare}
              onChange={(e) => setCompare(e.target.checked)}
            />
            Compare with original
          </label>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="sheet" ref={sheet}>
        <header>
          <div className="kicker">
            Mulligan · {setup.format} · Seed <span className="seed">{setup.seed}</span>
          </div>
          <h2>{setup.name}</h2>
          <p>
            {kept} of {run.hands.length} {run.hands.length === 1 ? "hand" : "hands"} complete ·{" "}
            {firstKeeps} first {firstKeeps === 1 ? "keep" : "keeps"} · {decisions - kept}{" "}
            {decisions - kept === 1 ? "mulligan" : "mulligans"}
          </p>
          <p className="feedback">
            Reply by hand and size. For example, “03 at six · keep, bottom the second land.”
          </p>
        </header>
        <List run={run} />
        {run.hands.map((hand, index) => {
          const turns = seen.filter((o) => o.index === index);
          if (!turns.length) return null;
          const extra = compare
            ? previous.filter(
                (o) => o.index === index && o.choice && !turns.some((t) => t.size === o.size),
              )
            : [];
          return (
            <article key={index}>
              <header>
                <h3>
                  Hand {handNumber(index)} · {hand.matchup}
                </h3>
                <div>
                  <span>{hand.post ? "Post-board" : "Pre-board"}</span> · On the {hand.position}
                </div>
              </header>
              {turns.map((offer) => {
                const original = compare
                  ? previous.find((o) => o.index === index && o.size === offer.size)
                  : undefined;
                return (
                  <section className="turn" key={offer.size}>
                    <div className="turn-label">At {offer.size}</div>
                    <div className="spread">
                      {offer.cards.map((card, i) => (
                        <Card key={i} name={card} catalog={catalog} />
                      ))}
                    </div>
                    <div className="verdict">
                      <Verdict offer={offer} />
                    </div>
                    {offer.choice?.note && <p className="note">{offer.choice.note}</p>}
                    {original?.choice && (
                      <div className="verdict prior">
                        Original <Verdict offer={original} />
                      </div>
                    )}
                  </section>
                );
              })}
              {extra.map((o) => (
                <section className="turn prior" key={o.size}>
                  <div className="turn-label">Original only · At {o.size}</div>
                  <div className="spread">
                    {o.cards.map((name, i) => (
                      <Card key={i} name={name} catalog={catalog} />
                    ))}
                  </div>
                  <div className="verdict">
                    <Verdict offer={o} />
                  </div>
                </section>
              ))}
            </article>
          );
        })}
      </div>
    </main>
  );
}
