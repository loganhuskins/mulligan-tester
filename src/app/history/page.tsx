import { runStore } from "@/features/practice/run-store";
import { HistoryList } from "@/features/practice/history-list";

export const dynamic = "force-dynamic";

export default function HistoryPage() {
  return (
    <main className="wrap">
      <div className="hero">
        <div>
          <div className="eyebrow">
            <span />
            Saved runs
          </div>
          <h1>
            History<span>.</span>
          </h1>
        </div>
      </div>
      <HistoryList runs={runStore().list()} />
    </main>
  );
}
