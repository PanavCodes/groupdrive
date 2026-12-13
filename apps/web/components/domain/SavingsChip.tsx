import { Badge } from "@/components/ui/badge";
import { formatInrExact, formatInrShort } from "@/lib/money/inr";

export function SavingsChip({
  savingsPaise,
  label = "vs benchmark",
}: {
  savingsPaise: number;
  label?: string;
}) {
  if (savingsPaise <= 0) {
    return <Badge variant="neutral">At benchmark estimate</Badge>;
  }

  return (
    <Badge
      variant="success"
      title={`Exact: ${formatInrExact(savingsPaise)}`}
      className="tabular-nums"
    >
      Save {formatInrShort(savingsPaise)} {label}
    </Badge>
  );
}
