import { Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";

function formatRemaining(targetDate: Date, now: Date): { label: string; urgent: boolean } {
  const diffMs = targetDate.getTime() - now.getTime();
  if (diffMs <= 0) {
    return { label: "Window ended", urgent: false };
  }
  const hours = Math.floor(diffMs / 3_600_000);
  const days = Math.floor(hours / 24);
  if (days >= 2) {
    return { label: `${days}d left`, urgent: days <= 3 };
  }
  if (hours >= 1) {
    return { label: `${hours}h left`, urgent: true };
  }
  const mins = Math.max(1, Math.floor(diffMs / 60_000));
  return { label: `${mins}m left`, urgent: true };
}

export function Countdown({
  targetDate,
  prefix,
  now = new Date(),
}: {
  targetDate: Date;
  prefix?: string;
  now?: Date;
}) {
  const { label, urgent } = formatRemaining(new Date(targetDate), now);

  return (
    <Badge variant={urgent ? "warn" : "neutral"} className="tabular-nums">
      <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{prefix ? `${prefix}: ${label}` : label}</span>
    </Badge>
  );
}
