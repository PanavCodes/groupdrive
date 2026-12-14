import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PoolCard } from "@/components/domain/PoolCard";
import { LAUNCH_MARKET_COVERAGE } from "@/lib/market";
import { listPublicPools } from "@/lib/queries/pools";
import { cn } from "@/lib/utils";

const STAGES = [
  { id: "all", label: "All pools" },
  { id: "open", label: "Open to join" },
  { id: "bidding", label: "Dealers bidding" },
  { id: "awarded", label: "Offers ready" },
] as const;

const SEGMENTS = ["all", "Compact SUV", "Midsize SUV", "Micro SUV", "Midsize Sedan", "Hatchback", "MPV"] as const;

const SORTS = [
  { id: "closing", label: "Closing soon" },
  { id: "members", label: "Most joined" },
  { id: "bidding", label: "Bidding now" },
] as const;

export const dynamic = "force-dynamic";

export default async function PoolsDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; segment?: string; sort?: string }>;
}) {
  const sp = await searchParams;
  const stateFilter = sp.state ?? "all";
  const segmentFilter = sp.segment ?? "all";
  const sortOrder =
    sp.sort === "members" || sp.sort === "bidding" ? sp.sort : ("closing" as const);

  const pools = await listPublicPools({
    state: stateFilter,
    segment: segmentFilter,
    sort: sortOrder,
  });

  const makeFilterHref = (next: {
    state?: string;
    segment?: string;
    sort?: string;
  }) => {
    const q = new URLSearchParams({
      state: next.state ?? stateFilter,
      segment: next.segment ?? segmentFilter,
      sort: next.sort ?? sortOrder,
    });
    return `/pools?${q.toString()}`;
  };

  const chipClass = (active: boolean) =>
    cn(
      "inline-flex min-h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
      active
        ? "border-[var(--text)] bg-[var(--text)] text-[var(--bg)]"
        : "border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:border-[var(--border-strong)]"
    );

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 px-4 py-12 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="eyebrow">{LAUNCH_MARKET_COVERAGE}</p>
          <h1 className="text-4xl text-[var(--text)] sm:text-5xl">Open pools</h1>
          <p className="max-w-[56ch] text-[var(--muted)]">
            Join buyers who want the same car. Joining is free, and your phone number stays private
            until you pick a dealer.
          </p>
        </div>
        <Button asChild variant="secondary">
          <Link href="/cars">Start a pool for another car</Link>
        </Button>
      </div>

      <div className="space-y-3 border-y border-[var(--border)] py-4">
        <nav aria-label="Filter by stage" className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {STAGES.map((st) => (
            <Link
              key={st.id}
              href={makeFilterHref({ state: st.id })}
              aria-current={stateFilter === st.id ? "page" : undefined}
              className={chipClass(stateFilter === st.id)}
            >
              {st.label}
            </Link>
          ))}
        </nav>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label="Filter by car type" className="-mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            {SEGMENTS.map((seg) => (
              <Link
                key={seg}
                href={makeFilterHref({ segment: seg })}
                aria-current={segmentFilter === seg ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-9 shrink-0 items-center rounded-full px-3 text-sm transition-colors",
                  segmentFilter === seg
                    ? "bg-[var(--accent-soft)] font-semibold text-[var(--accent)]"
                    : "text-[var(--muted)] hover:text-[var(--text)]"
                )}
              >
                {seg === "all" ? "All car types" : seg}
              </Link>
            ))}
          </nav>
          <nav aria-label="Sort pools" className="flex shrink-0 items-center gap-1 text-sm">
            <span className="mr-1 text-[var(--muted)]">Sort:</span>
            {SORTS.map((option) => (
              <Link
                key={option.id}
                href={makeFilterHref({ sort: option.id })}
                aria-current={sortOrder === option.id ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-9 items-center rounded-[var(--r-sm)] px-2",
                  sortOrder === option.id
                    ? "font-semibold text-[var(--text)] underline underline-offset-4"
                    : "text-[var(--muted)] hover:text-[var(--text)]"
                )}
              >
                {option.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      {pools.length === 0 ? (
        <EmptyState
          title="No pools match these filters"
          description="Clear the filters, or pick a car and start the first pool for it."
          action={
            <Button asChild size="sm" variant="secondary">
              <Link href="/pools">Show all pools</Link>
            </Button>
          }
        />
      ) : (
        <>
          <p className="text-sm text-[var(--muted)]" aria-live="polite">
            {pools.length} pool{pools.length === 1 ? "" : "s"}
          </p>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {pools.map((pool, index) => (
              <PoolCard key={pool.id} pool={pool} priority={index < 3} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
