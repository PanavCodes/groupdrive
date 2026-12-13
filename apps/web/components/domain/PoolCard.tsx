import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { formatInrExact, formatInrShort } from "@/lib/money/inr";
import type { PoolListItem } from "@/lib/queries/pools";
import { CarMediaFrame } from "./CarMediaFrame";
import { Countdown } from "./Countdown";
import { PoolProgress } from "./PoolProgress";

const STATE_BADGE_MAP: Record<string, { label: string; variant: "accent" | "info" | "success" | "warn" | "neutral" | "danger" }> = {
  open: { label: "Open to Join", variant: "accent" },
  locked: { label: "Locked · Prepping Bids", variant: "info" },
  bidding: { label: "Dealers Bidding (Sealed)", variant: "warn" },
  awarded: { label: "Awarded · Compare Bids", variant: "success" },
  booking: { label: "Booking Active", variant: "success" },
  fulfilled: { label: "Fulfilled", variant: "neutral" },
  cancelled: { label: "Cancelled", variant: "danger" },
  expired: { label: "Expired", variant: "neutral" },
};

export function PoolCard({ pool, priority = false }: { pool: PoolListItem; priority?: boolean }) {
  const badgeMeta = STATE_BADGE_MAP[pool.state] ?? { label: pool.state, variant: "neutral" as const };
  const activeDeadline =
    pool.state === "bidding" && pool.biddingEndsAt ? pool.biddingEndsAt : pool.closesAt;

  const seatsNeeded = Math.max(0, pool.minSize - pool.memberCount);

  return (
    <Card className="group flex flex-col justify-between overflow-hidden motion-safe:transition-[border-color,box-shadow] motion-safe:duration-150 hover:border-[var(--border-strong)] hover:shadow-[var(--sh-2)]">
      <div>
        <Link
          href={`/pools/${pool.slug}`}
          tabIndex={-1}
          aria-label={`Inspect ${pool.title}`}
          className="block"
        >
          <CarMediaFrame modelSlug={pool.modelSlug} alt={pool.title} priority={priority} />
        </Link>
        <CardHeader className="space-y-2 pb-3">
          <div className="flex items-center justify-between gap-2">
            <Badge variant={badgeMeta.variant}>{badgeMeta.label}</Badge>
            <div className="shrink-0">
              <Countdown targetDate={activeDeadline} />
            </div>
          </div>
          <CardTitle className="min-h-[3.25rem] text-base sm:text-lg leading-snug">
            <Link href={`/pools/${pool.slug}`} className="hover:text-[var(--accent)] transition-colors">
              {pool.title}
            </Link>
          </CardTitle>
          <p className="text-xs text-[var(--muted)]">
            {pool.cityName} · {pool.cycleTag}
            {pool.segmentFilter ? ` · ${pool.segmentFilter}` : ""}
          </p>
        </CardHeader>
      </div>

      <CardContent className="space-y-4">
        <PoolProgress
          memberCount={pool.memberCount}
          minSize={pool.minSize}
          targetSize={pool.targetSize}
        />

        <div className="flex items-center justify-between rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] px-3 py-2 text-xs">
          <span className="text-[var(--muted)]">Est. {pool.cityName} on-road</span>
          <span
            className="font-semibold text-[var(--text)] tabular-nums"
            title={
              pool.minEstimatedOnRoadPaise
                ? `Exact: ${formatInrExact(pool.minEstimatedOnRoadPaise)}`
                : undefined
            }
          >
            {pool.minEstimatedOnRoadPaise
              ? `From ${formatInrShort(pool.minEstimatedOnRoadPaise)}`
              : "See variants"}
          </span>
        </div>

        <p className="flex items-center gap-1.5 text-xs text-[var(--muted)] tabular-nums">
          <Lock className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" aria-hidden="true" />
          <span>
            {pool.bidCount > 0
              ? `${pool.bidCount} sealed dealer bid${pool.bidCount === 1 ? "" : "s"} logged`
              : seatsNeeded > 0
                ? `Needs ${seatsNeeded} more verified buyer${seatsNeeded === 1 ? "" : "s"} to unlock bidding`
                : "Minimum group size reached · Bidding ready"}
          </span>
        </p>
      </CardContent>

      <CardFooter className="flex items-center justify-between">
        <span className="text-xs text-[var(--muted)]">₹0 platform fee</span>
        <Link
          href={`/pools/${pool.slug}`}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
        >
          {pool.state === "awarded"
            ? "Compare Bids"
            : pool.state === "open"
              ? "Join Pool"
              : "Inspect Pool"}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </CardFooter>
    </Card>
  );
}
