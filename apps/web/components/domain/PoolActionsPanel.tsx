"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { JoinPoolSheet } from "./JoinPoolSheet";

export interface PoolVariantChoice {
  id: string;
  name: string;
  fuel: string;
  transmission: string;
  estimate: {
    totalOnRoadPaise: number;
  };
}

export function PoolActionsPanel({
  poolId,
  poolSlug,
  poolTitle,
  poolState,
  cityName = "Mumbai",
  modelTitle,
  memberCount = 0,
  targetSize = 12,
  minSize = 8,
  variants,
  isJoined,
  initialPreferences,
  isBuyerSignedIn,
  hasVerifiedPhone,
  userId,
  referralCode,
  canSeeOffers = false,
}: {
  poolId: string;
  poolSlug: string;
  poolTitle: string;
  poolState: string;
  cityName?: string;
  modelTitle?: string;
  memberCount?: number;
  targetSize?: number;
  minSize?: number;
  variants: PoolVariantChoice[];
  isJoined: boolean;
  initialPreferences?: {
    variantId: string;
    colorPref: string | null;
    wantsExchange: boolean;
    wantsFinanceQuote: boolean;
  } | null;
  isBuyerSignedIn: boolean;
  hasVerifiedPhone?: boolean;
  userId?: string;
  referralCode?: string;
  /** True once the pool has an offers section; the main action jumps to it (it holds sign-in for visitors). */
  canSeeOffers?: boolean;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [loading, setLoading] = React.useState(false);

  const canJoinOrLeave = poolState === "open";

  const handleLeave = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/pools/leave", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ poolId }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        pushToast({ title: json.error ?? "Could not leave the pool. Try again.", tone: "error" });
        return;
      }
      pushToast({ title: "You left the pool", tone: "info" });
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  const handleShareInvite = async () => {
    const baseUrl = window.location.origin;
    const shareUrl = userId
      ? `${baseUrl}/pools/${poolSlug}?ref=${encodeURIComponent(userId)}`
      : `${baseUrl}/pools/${poolSlug}`;

    try {
      await navigator.clipboard.writeText(shareUrl);
      pushToast({
        title: "Link copied",
        description: "Send it to friends who want this car. No one's number is shown on the page.",
        tone: "success",
      });
    } catch {
      pushToast({ title: shareUrl, tone: "info" });
    }
  };

  const sheetVariants = React.useMemo(
    () =>
      variants.map((v) => ({
        id: v.id,
        name: v.name,
        fuel: v.fuel,
        transmission: v.transmission,
        estimatedOnRoadPaise: v.estimate.totalOnRoadPaise,
      })),
    [variants]
  );

  const primaryAction = canJoinOrLeave ? (
    <JoinPoolSheet
      mode="join"
      cityName={cityName}
      modelTitle={modelTitle ?? poolTitle}
      poolId={poolId}
      poolSlug={poolSlug}
      poolTitle={poolTitle}
      memberCount={memberCount}
      targetSize={targetSize}
      minSize={minSize}
      variants={sheetVariants}
      isJoined={isJoined}
      initialPreferences={initialPreferences}
      isBuyerSignedIn={isBuyerSignedIn}
      hasVerifiedPhone={hasVerifiedPhone}
      referralCode={referralCode}
      triggerLabel={isJoined ? "Change my choices" : "Join this pool, free"}
      triggerSize="lg"
      triggerVariant={isJoined ? "secondary" : "primary"}
      triggerClassName="flex-1 sm:flex-none"
    />
  ) : canSeeOffers ? (
    <Button size="lg" asChild className="flex-1 sm:flex-none">
      <a href="#offers">See offers</a>
    </Button>
  ) : null;

  const shareButton = (compact: boolean) => (
    <Button
      variant="secondary"
      size={compact ? "icon" : "lg"}
      onClick={handleShareInvite}
      aria-label="Copy share link"
      className="shrink-0"
    >
      <Share2 className="h-4 w-4" aria-hidden="true" />
      {compact ? null : <span>Share</span>}
    </Button>
  );

  return (
    <>
      <div className="hidden flex-wrap items-center gap-3 sm:flex">
        {primaryAction}
        {shareButton(false)}
        {canJoinOrLeave && isJoined ? (
          <Button variant="ghost" onClick={handleLeave} disabled={loading}>
            {loading ? "Leaving..." : "Leave pool"}
          </Button>
        ) : null}
      </div>
      {canJoinOrLeave && isJoined ? (
        <p className="text-sm font-medium text-[var(--accent)]">You are in this pool.</p>
      ) : null}

      {/* Sticky mobile action bar (docs/07): main action always within thumb reach */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t border-[var(--border)] bg-[var(--surface)] p-3 sm:hidden">
        {primaryAction ?? (
          <p className="flex-1 text-sm text-[var(--muted)]">
            {poolState === "bidding" ? "Dealers are bidding. Offers open soon." : "This pool is not taking new buyers."}
          </p>
        )}
        {shareButton(true)}
        {canJoinOrLeave && isJoined ? (
          <Button variant="ghost" size="sm" onClick={handleLeave} disabled={loading}>
            Leave
          </Button>
        ) : null}
      </div>
    </>
  );
}
