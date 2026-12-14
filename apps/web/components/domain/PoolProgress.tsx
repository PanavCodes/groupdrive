import { Progress } from "@/components/ui/progress";

export function PoolProgress({
  memberCount,
  minSize,
  targetSize,
}: {
  memberCount: number;
  minSize: number;
  targetSize: number;
}) {
  const scaleMax = Math.max(targetSize, memberCount, minSize + 1);
  const percent = Math.round((memberCount / scaleMax) * 100);
  const minMarkerPercent = Math.round((minSize / scaleMax) * 100);
  const minMet = memberCount >= minSize;
  const needed = Math.max(0, minSize - memberCount);

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 text-sm tabular-nums">
        <span className="font-medium text-[var(--text)]">
          {memberCount} of {targetSize} buyers
        </span>
        <span className={minMet ? "font-medium text-[var(--accent)]" : "text-[var(--muted)]"}>
          {minMet ? "Enough for dealer bids" : `${needed} more for dealer bids`}
        </span>
      </div>
      <div className="relative">
        <Progress value={percent} label={`${memberCount} of ${targetSize} buyers joined`} />
        <div
          aria-hidden="true"
          title={`Dealers start bidding at ${minSize} buyers`}
          className="absolute -top-0.5 h-3 w-0.5 rounded-full bg-[var(--text)]"
          style={{ left: `calc(${Math.min(98, Math.max(2, minMarkerPercent))}% - 1px)` }}
        />
      </div>
    </div>
  );
}
