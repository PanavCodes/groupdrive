import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PoolCard } from "@/components/domain/PoolCard";
import { LAUNCH_MARKET_COVERAGE, LAUNCH_MARKET_LABEL } from "@/lib/market";
import { listPublicPools } from "@/lib/queries/pools";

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

  return (
    <div className="mx-auto max-w-[1200px] px-4 py-10 sm:px-6 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[var(--border)] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="accent">Privacy-First Buyer Pools</Badge>
            <Badge variant="neutral">{LAUNCH_MARKET_LABEL}</Badge>
          </div>
          <h1 className="mt-2 text-3xl font-semibold text-[var(--text)]">
            Active New-Car Buyer Pools
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">
            Join an existing pool or open one from any car page. Member phone numbers remain encrypted and hidden from everyone until you confirm an awarded bid.
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">{LAUNCH_MARKET_COVERAGE}</p>
        </div>
        <Button asChild size="sm">
          <Link href="/cars">Start a Pool from Catalog</Link>
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-4 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] p-3 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-[var(--muted)]">Stage:</span>
          {[
            { id: "all", label: "All Stages" },
            { id: "open", label: "Open" },
            { id: "bidding", label: "Dealers Bidding" },
            { id: "awarded", label: "Awarded" },
          ].map((st) => (
            <Link
              key={st.id}
              href={makeFilterHref({ state: st.id })}
              className={`rounded-[var(--r-sm)] px-2.5 py-1.5 font-medium ${
                stateFilter === st.id
                  ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                  : "bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
              }`}
            >
              {st.label}
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-[var(--muted)]">Segment:</span>
          {["all", "Compact SUV", "Midsize SUV", "Micro SUV", "Midsize Sedan", "Hatchback", "MPV"].map((seg) => (
            <Link
              key={seg}
              href={makeFilterHref({ segment: seg })}
              className={`rounded-[var(--r-sm)] px-2.5 py-1.5 font-medium ${
                segmentFilter === seg
                  ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                  : "bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
              }`}
            >
              {seg === "all" ? "All Segments" : seg}
            </Link>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-semibold text-[var(--muted)]">Sort:</span>
          {[
            { id: "closing", label: "Closing Soon" },
            { id: "members", label: "Most Joined" },
            { id: "bidding", label: "Bidding Live" },
          ].map((s) => (
            <Link
              key={s.id}
              href={makeFilterHref({ sort: s.id })}
              className={`rounded-[var(--r-sm)] px-2.5 py-1.5 font-medium ${
                sortOrder === s.id
                  ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                  : "bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
              }`}
            >
              {s.label}
            </Link>
          ))}
        </div>
      </div>

      {pools.length === 0 ? (
        <EmptyState
          title="No pools match these filters"
          description="Try clearing the stage/segment filters or explore our catalog to start a new pool."
          action={
            <Button asChild size="sm" variant="secondary">
              <Link href="/pools">Show All Pools</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {pools.map((pool, index) => (
            <PoolCard key={pool.id} pool={pool} priority={index < 3} />
          ))}
        </div>
      )}
    </div>
  );
}
