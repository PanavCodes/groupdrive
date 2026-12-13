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

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs tabular-nums">
        <span className="font-medium text-[var(--text)]">
          {memberCount} / {targetSize} buyers joined
        </span>
        <span className={minMet ? "font-medium text-[var(--accent)]" : "text-[var(--muted)]"}>
          {minMet ? `Min ${minSize} met · Bidding ready` : `${Math.max(0, minSize - memberCount)} more to unlock dealer bids`}
        </span>
      </div>
      <div className="relative pt-1">
        <Progress value={percent} label={`${memberCount} of ${targetSize} buyers joined`} />
        <div
          aria-hidden="true"
          title={`Minimum threshold: ${minSize} buyers`}
          className="absolute top-0.5 h-3.5 w-0.5 bg-[var(--text)]"
          style={{ left: `calc(${Math.min(98, Math.max(2, minMarkerPercent))}% - 1px)` }}
        />
      </div>
      <div className="flex justify-between text-[11px] text-[var(--muted)] tabular-nums">
        <span>Min threshold: {minSize}</span>
        <span>Target: {targetSize}</span>
      </div>
    </div>
  );
}
