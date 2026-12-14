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
    <div className="rounded-[var(--r-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
          <Scale className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
          <span>Fair price check</span>
        </p>
        {verdict === "below_estimate" && <Badge variant="success">Below our estimate</Badge>}
        {verdict === "near_estimate" && <Badge variant="neutral">Close to our estimate</Badge>}
        {verdict === "above_estimate" && <Badge variant="warn">Above our estimate</Badge>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 tabular-nums">
        <div>
          <p className="text-xs text-[var(--muted)]">Our on-road estimate</p>
          <p className="price text-2xl text-[var(--text)]" title={formatInrExact(fairEstimatePaise)}>
            {formatInrShort(fairEstimatePaise)}
          </p>
          <p className="text-[11px] text-[var(--muted)]">{formatInrExact(fairEstimatePaise)}</p>
        </div>

        {hasBid ? (
          <div>
            <p className="text-xs text-[var(--muted)]">Best offer</p>
            <p className="price text-2xl text-[var(--accent)]" title={formatInrExact(bidNetOnRoadPaise)}>
              {formatInrShort(bidNetOnRoadPaise)}
            </p>
            <p className="text-[11px] text-[var(--muted)]">
              {savingsPaise && savingsPaise > 0
                ? `${formatInrExact(savingsPaise)} below our estimate`
                : `${formatInrExact(Math.abs(savingsPaise ?? 0))} above our estimate`}
            </p>
          </div>
        ) : (
          <div>
            <p className="text-xs text-[var(--muted)]">When offers arrive</p>
            <p className="text-xs text-[var(--text)] mt-1">
              We check every dealer offer against this estimate, line by line, so you can tell a good price from a bad one.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
