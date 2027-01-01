"use client";
import { useSyncExternalStore, useRef, useState, useTransition } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  FileUp,
  Layers3,
  Minus,
  Plus,
  ScrollText,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { z } from "zod";
import { countCards, extractPlan, setupSchema, type Hand, type Setup } from "./engine";
import { cn } from "@/lib/utils";
import { previewRun, startRun } from "./actions";
import { defaults, example } from "./example";
import { handNumber } from "./run";
import { metagameFormats } from "./formats";
import type { CachedMetagame } from "./metagame-cache";
import { Opponents } from "./opponents";

type Field = "deck" | "plan";
const formats = [...metagameFormats, "Commander", "Limited", "Other"];
const uploadSchema = z
  .string()
  .max(262144)
  .refine((s) => !s.includes("\0") && s.trim().length > 0);
const guideError = "No swaps found. Use [Matchup] with +2 Card and -2 Card.";

function UploadButton({ field, read }: { field: Field; read: (field: Field, file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        type="file"
        hidden
        ref={input}
        aria-label={field === "deck" ? "Upload decklist" : "Upload sideboard plan"}
        accept={
          field === "deck" ? ".txt,.dec,.json,.dek,text/plain" : ".txt,.md,text/plain,text/markdown"
        }
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) read(field, file);
          e.target.value = "";
        }}
      />
      <button className="small outline" type="button" onClick={() => input.current?.click()}>
        <Upload />
        Upload
      </button>
    </>
  );
}

// Prevent file selection until React can handle the change event.
const subscribe = () => () => {};
export function Composer({
  previous,
  metagames,
}: {
  previous: Setup | undefined;
  metagames: CachedMetagame[];
}) {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [setup, setSetup] = useState<Setup>(previous ? { ...previous, seed: "" } : defaults);
  const [error, setError] = useState("");
  const [busy, begin] = useTransition();
  const [pool, setPool] = useState<Hand[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [curate, setCurate] = useState(false);
  const manual = Boolean(setup.order?.trim());
  const metagame =
    manual || setup.matchups.trim() ? undefined : metagames.find((m) => m.format === setup.format);
  const count = manual
    ? (setup.order?.split("\n").filter((s) => s.trim()).length ?? 0)
    : setup.count;
  function patch(values: Partial<Setup>) {
    setError("");
    setSetup((s) => ({ ...s, ...values }));
  }
  function submit() {
    const plan = extractPlan(setup.plan);
    if (setup.plan.trim() && !plan.trim()) {
      setError(guideError);
      return;
    }
    const clean = { ...setup, plan, metagame };
    if (curate && !pool.length) {
      if (!clean.seed.trim()) clean.seed = crypto.getRandomValues(new Uint32Array(1)).join("");
      clean.seed = clean.seed.trim();
      begin(async () => {
        const result = await previewRun(clean);
        if (!result.ok) {
          setError(result.error);
          return;
        }
        patch(clean);
        setPool(result.hands);
        setPicked([]);
        window.scrollTo(0, 0);
      });
      return;
    }
    begin(async () => {
      const problem = await startRun({ setup: clean, selected: curate ? picked : undefined });
      setError(problem);
    });
  }
  if (pool.length)
    return (
      <HandPool
        pool={pool}
        plan={setup.plan}
        error={error}
        setError={setError}
        busy={busy}
        submit={submit}
        edit={() => setPool([])}
        picked={picked}
        setPicked={setPicked}
      />
    );
  return (
    <form
      className="composer"
      inert={!ready}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <Sources setup={setup} count={count} patch={patch} setError={setError} begin={begin} />
      <Settings
        metagame={metagame}
        setup={setup}
        patch={patch}
        count={count}
        manual={manual}
        curate={curate}
        setCurate={setCurate}
        error={error}
        busy={busy}
      />
    </form>
  );
}

type SettingsProps = {
  metagame: CachedMetagame | undefined;
  setup: Setup;
  patch: (values: Partial<Setup>) => void;
  count: number;
  manual: boolean;
  curate: boolean;
  setCurate: (value: boolean) => void;
  error: string;
  busy: boolean;
};
function Settings({
  setup,
  patch,
  count,
  manual,
  curate,
  setCurate,
  error,
  busy,
  metagame,
}: SettingsProps) {
  return (
    <section className="panel settings">
      <h2>
        <SlidersHorizontal />
        Run settings
      </h2>
      <div className="two">
        <label>
          Format
          <select value={setup.format} onChange={(e) => patch({ format: e.target.value })}>
            {formats.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <div>
          <label htmlFor="count">Hands</label>
          <div className="stepper">
            <button
              type="button"
              aria-label="Fewer hands"
              disabled={manual || count <= 1}
              onClick={() => patch({ count: count - 1 })}
            >
              <Minus />
            </button>
            <input
              id="count"
              type="number"
              min="1"
              max="100"
              required
              disabled={manual}
              value={count || ""}
              onChange={(e) => patch({ count: Number(e.target.value) })}
            />
            <button
              type="button"
              aria-label="More hands"
              disabled={manual || count >= 100}
              onClick={() => patch({ count: count + 1 })}
            >
              <Plus />
            </button>
          </div>
        </div>
      </div>
      <Opponents setup={setup} metagame={metagame} />
      <fieldset>
        <legend>Play or draw</legend>
        <div className="segment">
          {(["mixed", "play", "draw"] as const).map((pos) => (
            <button
              type="button"
              key={pos}
              aria-pressed={setup.position === pos}
              onClick={() => patch({ position: pos })}
            >
              {pos === "mixed" ? (
                <>
                  <Shuffle />
                  Mixed
                </>
              ) : pos === "play" ? (
                "Play"
              ) : (
                "Draw"
              )}
            </button>
          ))}
        </div>
      </fieldset>
      <label>
        Run name <span>Optional</span>
        <input
          maxLength={120}
          placeholder="e.g. Izzet tempo"
          value={setup.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
      </label>
      <details>
        <summary>
          Advanced options
          <ChevronRight />
        </summary>
        <div className="advanced">
          <div className="two">
            <label>
              Start at
              <select
                value={setup.start ?? "7"}
                onChange={(e) => patch({ start: setupSchema.shape.start.parse(e.target.value) })}
              >
                {["7", "6", "5", "4", "mixed"].map((s) => (
                  <option key={s} value={s}>
                    {s === "mixed" ? "Mixed" : s + " cards"}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Seed
              <input
                maxLength={120}
                placeholder="Random"
                value={setup.seed}
                onChange={(e) => patch({ seed: e.target.value })}
              />
            </label>
          </div>
          <label>
            Matchup mix <span>Overrides automatic opponents</span>
            <textarea
              disabled={manual}
              value={setup.matchups}
              onChange={(e) => patch({ matchups: e.target.value })}
              placeholder={"Burn 60%\nControl 40%"}
            />
          </label>
          <label>
            Manual order <span>Overrides mix and count</span>
            <textarea
              value={setup.order ?? ""}
              onChange={(e) => patch({ order: e.target.value })}
              placeholder={"Burn | play | 7\nControl | draw | 6"}
            />
          </label>
          <label className="tick">
            <input
              type="checkbox"
              checked={Boolean(setup.balanced)}
              onChange={(e) => patch({ balanced: e.target.checked })}
            />
            Skip all-land and landless hands
          </label>
          <label className="tick">
            <input type="checkbox" checked={curate} onChange={(e) => setCurate(e.target.checked)} />{" "}
            Choose hands before the run
          </label>
        </div>
      </details>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="primary" disabled={busy}>
        {busy ? "Please wait…" : curate ? "Choose hands" : "Start run"}
        <ArrowRight />
      </button>
    </section>
  );
}

type PoolProps = {
  pool: Hand[];
  plan: string;
  error: string;
  setError: (message: string) => void;
  busy: boolean;
  submit: () => void;
  edit: () => void;
  picked: number[];
  setPicked: React.Dispatch<React.SetStateAction<number[]>>;
};
function HandPool({
  pool,
  plan,
  error,
  setError,
  busy,
  submit,
  edit,
  picked,
  setPicked,
}: PoolProps) {
  return (
    <section className="panel pool">
      <div className="row">
        <h2>Choose hands</h2>
        <button
          type="button"
          className="link"
          onClick={() => {
            edit();
            setError("");
          }}
        >
          Edit setup
        </button>
      </div>
      {plan && <p>Choose one pre-board hand for every two post-board hands.</p>}
      <div className="pool-list">
        {pool.map((h, i) => (
          <button
            type="button"
            key={i}
            aria-pressed={picked.includes(i)}
            onClick={() => {
              setError("");
              setPicked((p) => (p.includes(i) ? p.filter((n) => n !== i) : [...p, i]));
            }}
          >
            <span>
              {handNumber(i)} · {h.matchup} · {h.post ? "Post" : "Pre"}-board · {h.position} ·{" "}
              {h.start}
            </span>
            {h.draws[7 - h.start]?.join(" · ")}
          </button>
        ))}
      </div>
      {error && <p role="alert">{error}</p>}
      <button type="button" className="primary" disabled={!picked.length || busy} onClick={submit}>
        Start run · {picked.length}
        <ArrowRight />
      </button>
    </section>
  );
}

type SourceProps = Pick<SettingsProps, "setup" | "count" | "patch"> & {
  setError: (message: string) => void;
  begin: React.TransitionStartFunction;
};
function Sources({ setup, count, patch, setError, begin }: SourceProps) {
  const [expanded, setExpanded] = useState(Boolean(setup.plan));
  const [drag, setDrag] = useState<Field>();
  const { mainCount, sideCount } = countCards(setup.deck);
  const pre = Math.round(count / 3);
  function read(field: Field, file: File) {
    if (file.size > 262144) {
      setError("Use a file under 256 KB.");
      return;
    }
    begin(async () => {
      try {
        const parsed = uploadSchema.safeParse(await file.text());
        if (!parsed.success) {
          setError("Choose a nonempty text file.");
          return;
        }
        if (field === "plan") {
          const plan = extractPlan(parsed.data);
          if (!plan.trim()) {
            setError(guideError);
            return;
          }
          patch({ plan });
          setExpanded(true);
        } else {
          patch({ deck: parsed.data, name: file.name.replace(/\.[^.]+$/, "").slice(0, 120) });
        }
      } catch {
        setError("Unable to read that file.");
      }
    });
  }
  function drop(field: Field) {
    return {
      onDragOver: (event: React.DragEvent) => {
        event.preventDefault();
        setDrag(field);
      },
      onDragLeave: () => setDrag(undefined),
      onDrop: (event: React.DragEvent) => {
        event.preventDefault();
        setDrag(undefined);
        const file = event.dataTransfer.files[0];
        if (file) read(field, file);
      },
    };
  }

  return (
    <>
      {" "}
      <div className="sources">
        <section className={cn("panel deck", drag === "deck" && "drag")} {...drop("deck")}>
          <div className="row">
            <h2>
              <Layers3 />
              Decklist
            </h2>
            <div className="actions">
              {setup.deck ? (
                <button
                  className="link small"
                  type="button"
                  onClick={() => patch({ deck: "", name: "" })}
                >
                  <X />
                  Clear
                </button>
              ) : (
                <button
                  type="button"
                  className="link small"
                  onClick={() => {
                    patch(example);
                    setExpanded(true);
                  }}
                >
                  <Sparkles />
                  Load example
                </button>
              )}
              <UploadButton read={read} field="deck" />
            </div>
          </div>
          <div className="editor">
            <textarea
              spellCheck={false}
              aria-label="Decklist"
              value={setup.deck}
              onChange={(e) => patch({ deck: e.target.value })}
              placeholder={
                "Paste a decklist or drop a file here…\n\n4 Lightning Bolt\n4 Monastery Swiftspear\n18 Mountain\n\nSideboard\n2 Abrade"
              }
            />
            <div className="counts">
              <span>
                <strong>{mainCount}</strong> Main
              </span>
              <span>
                <strong>{sideCount}</strong> Sideboard
              </span>
              <span>TXT / JSON</span>
            </div>
          </div>
        </section>
        <section className={cn("panel plan", drag === "plan" && "drag")} {...drop("plan")}>
          <div className="row">
            <button
              type="button"
              aria-expanded={expanded}
              className="disclosure"
              onClick={() => setExpanded(!expanded)}
            >
              <ScrollText />
              Sideboard plan <ChevronDown className={expanded ? "up" : ""} />
            </button>
            <UploadButton read={read} field="plan" />
          </div>
          {expanded && (
            <>
              <textarea
                aria-label="Sideboard plan"
                spellCheck={false}
                value={setup.plan}
                onChange={(e) => patch({ plan: e.target.value })}
                placeholder={"[Aggro]\n+2 Abrade\n-2 Spell Pierce"}
              />
              <div className="row hint">
                <span>One swap per line. Use [Matchup] headings.</span>
                {setup.plan && (
                  <button type="button" className="link" onClick={() => patch({ plan: "" })}>
                    Clear plan
                  </button>
                )}
              </div>
            </>
          )}
          {setup.plan.trim() ? (
            <div className="mix">
              <Check />
              {pre} pre-board · {count - pre} post-board
            </div>
          ) : (
            <p className="hint">Optional · ⅓ pre-board, ⅔ post-board</p>
          )}
        </section>
      </div>
      {drag && (
        <div className="drop-message">
          <FileUp />
          Drop to import
        </div>
      )}
    </>
  );
}
