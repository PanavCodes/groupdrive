import { ShieldCheck } from "lucide-react";
import { Badge } from "./badge";

export function VerifiedBadge({ label = "GST + OEM Verified" }: { label?: string }) {
  return (
    <Badge variant="accent">
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}
