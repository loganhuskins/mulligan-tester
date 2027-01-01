"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowLeft, BookOpen, Check, RotateCcw, ScrollText } from "lucide-react";
import { recordChoice } from "./actions";
import type { Offer } from "./run";
import type { Setup } from "./engine";
import type { Catalog } from "./card-info";
import { Card } from "./card";

type Props = {
  id: number;
  revision: number;
  setup: Setup;
  offer: Offer;
  count: number;
  catalog: Catalog;
};

export function Practice({ id, revision, setup, offer, count, catalog }: Props) {
  const [bottom, setBottom] = useState<number[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, begin] = useTransition();
  const { hand, index, size, cards } = offer;
  const required = 7 - size;
  function toggle(i: number) {
    setBottom((current) =>
      current.includes(i)
        ? current.filter((n) => n !== i)
        : current.length < required
          ? [...current, i]
          : current,
    );
  }
  function decide(kind: "keep" | "mulligan") {
    begin(async () => {
      const choice = kind === "keep" ? { kind, note, bottom } : { kind, note };
      const failure = await recordChoice({ id, revision, choice });
      if (failure) setError(failure);
    });
  }
  return (
    <main className="wrap practice">
      <div className="row run-line">
        <Link className="link" href="/history">
          <ArrowLeft />
          History
        </Link>
        <span>{setup.name}</span>
        <Link className="link" href={"/run/" + id + "?review=1"}>
          <BookOpen />
          Review
        </Link>
      </div>
      <div className="progress">
        <div style={{ width: ((index + 1) / count) * 100 + "%" }} />
      </div>
      <div className="table-head">
        <div className="eyebrow">
          Hand {index + 1} of {count}
        </div>
        <h1>{hand.matchup === "Unknown" ? "Unknown opponent" : "vs. " + hand.matchup}</h1>
        <div className="badges">
          <span>{hand.post ? "Post-board" : "Pre-board"}</span>
          <span>On the {hand.position}</span>
          <span>Keep up to {size}</span>
        </div>
      </div>
      <div className="cards">
        {cards.map((name, i) => {
          const order = bottom.indexOf(i);
          const face = <Card name={name} catalog={catalog} />;
          return required ? (
            <button
              key={i}
              type="button"
              className="choice-card"
              aria-label={"Bottom card " + (i + 1) + ", " + name}
              disabled={busy || (order < 0 && bottom.length === required)}
              aria-pressed={order >= 0}
              onClick={() => toggle(i)}
            >
              {face}
              {order >= 0 && (
                <span className="rank">
                  <ArrowDown />
                  {order + 1}
                </span>
              )}
            </button>
          ) : (
            <div className="choice-card" key={i}>
              {face}
            </div>
          );
        })}
      </div>
      <div className="decision">
        {required > 0 && (
          <strong aria-live="polite">
            Select {required} to bottom · {bottom.length}/{required}
          </strong>
        )}
        <input
          aria-label="Decision note"
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add a note (optional)"
        />
        <div className="actions">
          {size > 4 && (
            <button
              className="outline"
              type="button"
              disabled={busy}
              onClick={() => decide("mulligan")}
            >
              <RotateCcw />
              Mulligan
            </button>
          )}
          <button
            className="primary"
            type="button"
            disabled={busy || bottom.length !== required}
            onClick={() => decide("keep")}
          >
            <Check />
            Keep {size}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {setup.plan && (
          <details>
            <summary>
              <ScrollText />
              Sideboard plan
            </summary>
            <pre>{setup.plan}</pre>
          </details>
        )}
      </div>
    </main>
  );
}
