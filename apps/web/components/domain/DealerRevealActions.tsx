"use client";

import * as React from "react";
import { PhoneCall, Unlock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

export function DealerRevealActions({
  poolId,
  bidId,
  buyerId,
  allowedMode,
}: {
  poolId: string;
  bidId: string;
  buyerId: string;
  allowedMode: "masked_call" | "direct";
}) {
  const { pushToast } = useToast();
  const [loading, setLoading] = React.useState(false);
  const [revealResult, setRevealResult] = React.useState<
    | { mode: "masked_call"; virtualNumber: string }
    | { mode: "direct"; phoneE164: string }
    | null
  >(null);

  const handleReveal = async (mode: "masked_call" | "direct") => {
    setLoading(true);
    try {
      const res = await fetch("/api/dealer/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ poolId, bidId, buyerId, mode }),
      });
      const json = (await res.json()) as {
        error?: string;
        mode?: "masked_call" | "direct";
        virtualNumber?: string;
        phoneE164?: string;
      };
      if (!res.ok) {
        pushToast({ title: json.error ?? "Contact reveal denied", tone: "error" });
        return;
      }
      if (json.mode === "masked_call" && json.virtualNumber) {
        setRevealResult({ mode: "masked_call", virtualNumber: json.virtualNumber });
        pushToast({ title: "Masked call bridge provisioned", tone: "success" });
      } else if (json.mode === "direct" && json.phoneE164) {
        setRevealResult({ mode: "direct", phoneE164: json.phoneE164 });
        pushToast({ title: "Consented direct contact unlocked (audited)", tone: "success" });
      }
    } finally {
      setLoading(false);
    }
  };

  if (revealResult) {
    return (
      <Badge variant="success" className="tabular-nums">
        {revealResult.mode === "masked_call"
          ? `Bridge: ${revealResult.virtualNumber}`
          : `Consented: ${revealResult.phoneE164}`}
      </Badge>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="secondary" disabled={loading} onClick={() => handleReveal("masked_call")}>
        <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Masked Bridge Call</span>
      </Button>
      {allowedMode === "direct" ? (
        <Button size="sm" disabled={loading} onClick={() => handleReveal("direct")}>
          <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Unlock Consented Contact</span>
        </Button>
      ) : null}
    </div>
  );
}
