"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Plus, Search } from "lucide-react";
import type { runStore } from "./run-store";

type HistoryProps = { runs: ReturnType<ReturnType<typeof runStore>["list"]> };

export function HistoryList({ runs }: HistoryProps) {
  const [query, setQuery] = useState("");
  const matches = runs.filter((r) =>
    [r.name, r.seed, r.format].some((value) =>
      value.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );
  return (
    <section className="panel history">
      <div className="row">
        <label className="search">
          <Search />
          <input
            type="search"
            aria-label="Search runs"
            placeholder="Search by name, format or seed"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <Link className="link" href="/">
          <Plus />
          New run
        </Link>
      </div>
      {matches.length === 0 && (
        <p className="empty">{runs.length ? "No matches." : "No runs yet."}</p>
      )}
      {matches.map((row) => {
        const done = row.count === row.kept;
        return (
          <div className="history-row" key={row.id}>
            <div>
              <Link href={"/run/" + row.id}>{row.name}</Link>
              <div className="hint">
                {row.format} ·{" "}
                {new Date(row.updated).toLocaleString("en-US", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "America/Chicago",
                })}
              </div>
            </div>
            <code>{row.seed}</code>
            <span>
              {row.kept}/{row.count} hands
            </span>
            <Link className="link" href={"/run/" + row.id}>
              {done ? "Review" : "Resume"}
              <ChevronRight />
            </Link>
            <Link className="link" href={"/?from=" + row.id}>
              Reuse list
            </Link>
          </div>
        );
      })}
    </section>
  );
}
