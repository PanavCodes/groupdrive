import { Scale } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatInrExact, formatInrShort } from "@/lib/money/inr";

export function FairPriceMeter({
  fairEstimatePaise,
  bidNetOnRoadPaise,
  verdict,
  savingsPaise,
}: {
  fairEstimatePaise: number;
  bidNetOnRoadPaise?: number;
  verdict?: "below_estimate" | "near_estimate" | "above_estimate";
  savingsPaise?: number;
}) {
  const hasBid = typeof bidNetOnRoadPaise === "number";

  return (
    <div className="rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
          <Scale className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          <span>GroupDrive Fair Price Meter</span>
        </p>
        {verdict === "below_estimate" && <Badge variant="success">Below Benchmark</Badge>}
        {verdict === "near_estimate" && <Badge variant="neutral">Near Benchmark</Badge>}
        {verdict === "above_estimate" && <Badge variant="warn">Above Benchmark</Badge>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 tabular-nums">
        <div>
          <p className="text-xs text-[var(--muted)]">Indicative Standard On-Road (MH)</p>
          <p className="text-base font-semibold text-[var(--text)]" title={formatInrExact(fairEstimatePaise)}>
            {formatInrShort(fairEstimatePaise)}
          </p>
          <p className="text-[11px] text-[var(--muted)]">{formatInrExact(fairEstimatePaise)}</p>
        </div>

        {hasBid ? (
          <div>
            <p className="text-xs text-[var(--muted)]">Winning / Compared Net Bid</p>
            <p className="text-base font-semibold text-[var(--accent)]" title={formatInrExact(bidNetOnRoadPaise)}>
              {formatInrShort(bidNetOnRoadPaise)}
            </p>
            <p className="text-[11px] text-[var(--muted)]">
              {savingsPaise && savingsPaise > 0
                ? `${formatInrExact(savingsPaise)} under standard estimate`
                : `${formatInrExact(Math.abs(savingsPaise ?? 0))} delta vs benchmark`}
            </p>
          </div>
        ) : (
          <div>
            <p className="text-xs text-[var(--muted)]">Sealed Bid Benchmark Gate</p>
            <p className="text-xs text-[var(--text)] mt-1">
              Dealer bids will be compared line-by-line against this MH statutory estimate when the bidding window closes.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
