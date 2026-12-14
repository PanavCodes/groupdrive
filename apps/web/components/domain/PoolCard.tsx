import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { formatInrExact, formatInrShort } from "@/lib/money/inr";
import type { PoolListItem } from "@/lib/queries/pools";
import { CarMediaFrame } from "./CarMediaFrame";
import { Countdown } from "./Countdown";
import { PoolProgress } from "./PoolProgress";

const STATE_BADGE_MAP: Record<string, { label: string; variant: "accent" | "info" | "success" | "warn" | "neutral" | "danger" }> = {
  open: { label: "Open to join", variant: "accent" },
  locked: { label: "Full · bids opening", variant: "info" },
  bidding: { label: "Dealers bidding", variant: "warn" },
  awarded: { label: "Offers ready", variant: "success" },
  booking: { label: "Booking", variant: "success" },
  fulfilled: { label: "Delivered", variant: "neutral" },
  cancelled: { label: "Cancelled", variant: "danger" },
  expired: { label: "Expired", variant: "neutral" },
};

const ACTION_LABEL: Record<string, string> = {
  open: "Join pool",
  awarded: "See offers",
  bidding: "View pool",
};

export function PoolCard({ pool, priority = false }: { pool: PoolListItem; priority?: boolean }) {
  const badgeMeta = STATE_BADGE_MAP[pool.state] ?? { label: pool.state, variant: "neutral" as const };
  const activeDeadline =
    pool.state === "bidding" && pool.biddingEndsAt ? pool.biddingEndsAt : pool.closesAt;
  const carName = pool.brandName && pool.modelName ? `${pool.brandName} ${pool.modelName}` : pool.title;

  return (
    <Card className="group relative flex flex-col overflow-hidden shadow-none motion-safe:transition-[border-color,box-shadow] motion-safe:duration-150 hover:border-[var(--border-strong)] hover:shadow-[var(--sh-2)]">
      <CarMediaFrame
        modelSlug={pool.modelSlug}
        alt={carName}
        priority={priority}
        className="rounded-none border-0 border-b border-[var(--border)]"
      />
      <CardContent className="flex flex-1 flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <Badge variant={badgeMeta.variant}>{badgeMeta.label}</Badge>
          <Countdown targetDate={activeDeadline} />
        </div>

        <div className="space-y-1">
          <CardTitle className="text-lg leading-snug">
            {/* The whole card is clickable through this link's stretched overlay */}
            <Link
              href={`/pools/${pool.slug}`}
              className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
            >
              {carName}
            </Link>
          </CardTitle>
          <p className="text-sm text-[var(--muted)]">
            {pool.cityName}
            {pool.segmentFilter ? ` · ${pool.segmentFilter}` : ""}
          </p>
        </div>

        <PoolProgress
          memberCount={pool.memberCount}
          minSize={pool.minSize}
          targetSize={pool.targetSize}
        />

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-[var(--border)] pt-4">
          <div>
            <p className="text-xs text-[var(--muted)]">On-road from</p>
            <p
              className="price text-xl text-[var(--text)]"
              title={
                pool.minEstimatedOnRoadPaise
                  ? `Estimate: ${formatInrExact(pool.minEstimatedOnRoadPaise)}`
                  : undefined
              }
            >
              {pool.minEstimatedOnRoadPaise ? formatInrShort(pool.minEstimatedOnRoadPaise) : "See variants"}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent)] group-hover:underline">
            {ACTION_LABEL[pool.state] ?? "View pool"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
