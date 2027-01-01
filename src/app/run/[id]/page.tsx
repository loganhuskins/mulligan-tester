import { notFound } from "next/navigation";
import { runId, runStore } from "@/features/practice/run-store";
import { runCatalog } from "@/features/practice/catalog";
import { currentOffer } from "@/features/practice/run";
import { Practice } from "@/features/practice/practice";
import { Review } from "@/features/practice/review";

export const dynamic = "force-dynamic";

export default async function RunPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ review?: string }>;
}) {
  const parsed = runId.safeParse((await params).id);
  if (!parsed.success) notFound();
  const store = runStore();
  const run = store.find(parsed.data);
  if (!run) notFound();
  const offer = currentOffer(run);
  const catalog = runCatalog(run.hands);
  if (offer && !(await searchParams).review)
    return (
      <Practice
        key={run.id + "-" + run.choices.length}
        id={run.id}
        revision={run.choices.length}
        setup={run.setup}
        offer={offer}
        count={run.hands.length}
        catalog={catalog}
      />
    );
  const prior = run.source ? store.find(run.source) : undefined;
  return <Review run={run} catalog={catalog} prior={prior?.choices} />;
}
