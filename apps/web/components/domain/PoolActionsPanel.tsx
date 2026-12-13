"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useToast } from "@/components/ui/toast";
import { formatInrShort } from "@/lib/money/inr";

export interface PoolVariantChoice {
  id: string;
  name: string;
  fuel: string;
  transmission: string;
  estimate: {
    totalOnRoadPaise: number;
  };
}

const POPULAR_COLOURS = [
  "Pristine White",
  "Daytona Grey",
  "Obsidian Black",
  "Flame Red",
  "Ocean Blue",
];

export function PoolActionsPanel({
  poolId,
  poolSlug,
  poolTitle,
  poolState,
  variants,
  isJoined,
  initialPreferences,
  isBuyerSignedIn,
  userId,
  referralCode,
}: {
  poolId: string;
  poolSlug: string;
  poolTitle: string;
  poolState: string;
  variants: PoolVariantChoice[];
  isJoined: boolean;
  initialPreferences?: {
    variantId: string;
    colorPref: string | null;
    wantsExchange: boolean;
    wantsFinanceQuote: boolean;
  } | null;
  isBuyerSignedIn: boolean;
  userId?: string;
  referralCode?: string;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [variantId, setVariantId] = React.useState(
    initialPreferences?.variantId ?? variants[0]?.id ?? ""
  );
  const [colorPref, setColorPref] = React.useState(initialPreferences?.colorPref ?? "");
  const [wantsExchange, setWantsExchange] = React.useState(
    initialPreferences?.wantsExchange ?? false
  );
  const [wantsFinanceQuote, setWantsFinanceQuote] = React.useState(
    initialPreferences?.wantsFinanceQuote ?? false
  );
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const canJoinOrLeave = poolState === "open";

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/pools/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          poolId,
          variantId,
          colorPref,
          wantsExchange,
          wantsFinanceQuote,
          referralCode,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to join pool");
        return;
      }
      setSheetOpen(false);
      pushToast({
        title: isJoined ? "Pool preferences updated" : "Joined pool anonymously",
        description: isJoined
          ? "Your variant and colour demand signals have been updated."
          : "Your handle appears publicly; phone stays encrypted.",
        tone: "success",
      });
      router.refresh();
    } catch {
      setError("Network error joining pool");
    } finally {
      setLoading(false);
    }
  };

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
        pushToast({ title: json.error ?? "Could not leave pool", tone: "error" });
        return;
      }
      pushToast({ title: "Left pool before lock", tone: "info" });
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
    const text = `Join the ${poolTitle} on GroupDrive (zero WhatsApp group spam, verified dealers bid for group price): ${shareUrl}`;

    try {
      await navigator.clipboard.writeText(shareUrl);
      pushToast({
        title: "Anonymised pool invite link copied",
        description: "Share safely via 1:1 chat — member phones stay private.",
        tone: "success",
      });
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
    }
  };

  const joinControls = (
    <>
      {!canJoinOrLeave ? (
        <Button disabled variant="secondary" className="w-full sm:w-auto">
          {poolState === "bidding" ? "Pool Locked · Bidding Active" : `Pool Status: ${poolState}`}
        </Button>
      ) : !isBuyerSignedIn ? (
        <Button asChild size="lg" className="w-full sm:w-auto">
          <Link href={`/login?next=/pools/${poolSlug}`}>Sign in with +91 OTP to Join</Link>
        </Button>
      ) : (
        <>
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <Button
                size={isJoined ? "sm" : "lg"}
                variant={isJoined ? "primary" : "primary"}
                className="w-full sm:w-auto"
              >
                {isJoined ? "Edit Preferences" : "Join Pool · ₹0 Fee"}
              </Button>
            </SheetTrigger>
            <SheetContent side="right">
              <SheetTitle>{isJoined ? `Update Preferences · ${poolTitle}` : `Join ${poolTitle}`}</SheetTitle>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Dealers see only aggregate variant and colour totals — your identity stays hidden unless you confirm a winning bid.
              </p>
              <form onSubmit={handleJoin} className="mt-5 space-y-4">
                <div className="space-y-1.5">
                  <Label>Preferred Variant</Label>
                  <Select value={variantId} onValueChange={setVariantId}>
                    <SelectTrigger aria-label="Preferred variant">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {variants.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.name} ({formatInrShort(v.estimate.totalOnRoadPaise)} est.)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="join-color">Colour Preference (optional, non-binding)</Label>
                  <div className="flex flex-wrap gap-1.5">
                    {POPULAR_COLOURS.map((colour) => (
                      <button
                        key={colour}
                        type="button"
                        onClick={() => setColorPref(colour)}
                        className={`rounded-[var(--r-sm)] px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                          colorPref === colour
                            ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                            : "border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
                        }`}
                      >
                        {colour}
                      </button>
                    ))}
                  </div>
                  <Input
                    id="join-color"
                    placeholder="Or enter a custom OEM shade"
                    value={colorPref}
                    onChange={(e) => setColorPref(e.target.value)}
                  />
                </div>

                <div className="space-y-2 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] p-3 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wantsExchange}
                      onChange={(e) => setWantsExchange(e.target.checked)}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    <span>I want an old-car exchange evaluation included</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wantsFinanceQuote}
                      onChange={(e) => setWantsFinanceQuote(e.target.checked)}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    <span>Show dealer finance rate options alongside cash quote</span>
                  </label>
                </div>

                {error ? (
                  <p role="alert" className="text-xs font-medium text-[var(--danger)]">
                    {error}
                  </p>
                ) : null}

                <Button type="submit" size="lg" className="w-full" disabled={loading}>
                  {loading
                    ? "Saving Spot..."
                    : isJoined
                      ? "Save Updated Preferences"
                      : "Confirm Anonymised Pool Spot"}
                </Button>
              </form>
            </SheetContent>
          </Sheet>

          {isJoined ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleLeave}
              disabled={loading}
              className="w-full sm:w-auto"
            >
              {loading ? "Updating..." : "Leave Pool"}
            </Button>
          ) : null}
        </>
      )}

      <Button variant="secondary" onClick={handleShareInvite} className="shrink-0">
        <Share2 className="h-4 w-4" aria-hidden="true" />
        <span>Share Link</span>
      </Button>
    </>
  );

  return (
    <>
      <div className="hidden sm:flex flex-wrap items-center gap-2.5">{joinControls}</div>

      {/* Sticky mobile bottom CTA bar at 360px per docs/07 */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex sm:hidden items-center gap-2 border-t border-[var(--border)] bg-[var(--surface)]/95 p-3 shadow-[var(--sh-2)]">
        {joinControls}
      </div>
    </>
  );
}
