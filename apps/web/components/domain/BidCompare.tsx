"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Lock, PhoneCall, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/toast";
import { formatInrExact, formatInrShort } from "@/lib/money/inr";
import type { RankedBidDetailed } from "@/lib/queries/pools";
import type { RankingWeights } from "@/lib/domain/ranking";
import { PriceBreakdown } from "./PriceBreakdown";

export function BidCompare({
  poolId,
  poolState,
  bids,
  weights,
  alreadyConfirmedBidId,
}: {
  poolId: string;
  poolState: string;
  bids: RankedBidDetailed[];
  weights: RankingWeights;
  alreadyConfirmedBidId: string | null;
}) {
  const router = useRouter();
  const { pushToast } = useToast();
  const topThree = bids.slice(0, 3);

  const [selectedBid, setSelectedBid] = React.useState<RankedBidDetailed | null>(null);
  const [shareMode, setShareMode] = React.useState<"masked_call" | "direct">("masked_call");
  const [consentChecked, setConsentChecked] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  if (topThree.length === 0) return null;

  const lowestNetPaise = Math.min(...topThree.map((b) => b.netOnRoadPaise));
  const fastestDelivery = Math.min(...topThree.map((b) => b.deliveryDays));
  const bestRating = Math.max(...topThree.map((b) => b.dealerRating));
  const bestFreebies = Math.max(...topThree.map((b) => b.freebiesValuePaise));

  const confirmSelection = async () => {
    if (!selectedBid) return;
    setError(null);
    if (!consentChecked) {
      setError("Explicit per-dealer consent is required before confirmation.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/pools/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          poolId,
          bidId: selectedBid.bidId,
          shareMode,
          grantContactConsent: true,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Could not confirm booking award");
        return;
      }
      setSelectedBid(null);
      pushToast({
        title: "Award confirmed",
        description:
          shareMode === "masked_call"
            ? "Masked virtual call bridge enabled — your real number stays private."
            : "Consented direct contact unlock recorded for this dealership.",
        tone: "success",
      });
      router.refresh();
    } catch {
      setError("Network error confirming award");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section aria-labelledby="compare-heading" className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge variant="success">Awarded · Up to 3 Top Sealed Bids</Badge>
          <h2 id="compare-heading" className="mt-2 text-2xl font-semibold text-[var(--text)]">
            Side-by-Side Bid Comparison
          </h2>
          <p className="text-xs text-[var(--muted)] mt-1 tabular-nums">
            Deterministic score weights: Price {weights.price}% · Delivery SLA {weights.delivery}% · Dealer Rating {weights.rating}% · Freebies {weights.freebies}%
          </p>
        </div>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Metric</TableHead>
            {topThree.map((bid) => (
              <TableHead key={bid.bidId}>
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[var(--text)] normal-case font-semibold">
                      #{bid.rank} {bid.dealerName}
                    </span>
                    {bid.rank === 1 ? <Badge variant="accent">Top Ranked</Badge> : null}
                  </div>
                  <p className="text-[11px] font-normal text-[var(--muted)] tabular-nums">
                    Score {bid.totalScore}/100
                  </p>
                </div>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="tabular-nums">
          <TableRow>
            <TableCell className="font-medium">Net On-Road Total</TableCell>
            {topThree.map((bid) => {
              const isBest = bid.netOnRoadPaise === lowestNetPaise;
              return (
                <TableCell key={bid.bidId} className={isBest ? "bg-[var(--accent-soft)]/40 font-semibold text-[var(--accent)]" : ""}>
                  <div>{formatInrShort(bid.netOnRoadPaise)}</div>
                  <div className="text-[11px] text-[var(--muted)] font-normal">{formatInrExact(bid.netOnRoadPaise)}</div>
                </TableCell>
              );
            })}
          </TableRow>

          <TableRow>
            <TableCell className="font-medium">Applied Group Discount</TableCell>
            {topThree.map((bid) => (
              <TableCell key={bid.bidId}>
                -{formatInrExact(bid.applicableDiscountPaise)}
              </TableCell>
            ))}
          </TableRow>

          <TableRow>
            <TableCell className="font-medium">Savings vs Std. On-Road</TableCell>
            {topThree.map((bid) => (
              <TableCell
                key={bid.bidId}
                className={
                  bid.fairPriceComparison.savingsPaise > 0
                    ? "font-semibold text-[var(--accent)]"
                    : "text-[var(--muted)]"
                }
              >
                {bid.fairPriceComparison.savingsPaise > 0
                  ? `Saves ${formatInrExact(bid.fairPriceComparison.savingsPaise)}`
                  : "At benchmark"}
              </TableCell>
            ))}
          </TableRow>

          <TableRow>
            <TableCell className="font-medium">Estimated Delivery SLA</TableCell>
            {topThree.map((bid) => {
              const isBest = bid.deliveryDays === fastestDelivery;
              return (
                <TableCell key={bid.bidId} className={isBest ? "bg-[var(--accent-soft)]/40 font-semibold text-[var(--accent)]" : ""}>
                  {bid.deliveryDays} days
                </TableCell>
              );
            })}
          </TableRow>

          <TableRow>
            <TableCell className="font-medium">Dealer Verified Rating</TableCell>
            {topThree.map((bid) => {
              const isBest = bid.dealerRating === bestRating;
              return (
                <TableCell key={bid.bidId} className={isBest ? "bg-[var(--accent-soft)]/40 font-semibold" : ""}>
                  {bid.dealerRating.toFixed(1)} / 5.0
                </TableCell>
              );
            })}
          </TableRow>

          <TableRow>
            <TableCell className="font-medium">Included Accessories Value</TableCell>
            {topThree.map((bid) => {
              const isBest = bid.freebiesValuePaise === bestFreebies && bestFreebies > 0;
              return (
                <TableCell key={bid.bidId} className={isBest ? "bg-[var(--accent-soft)]/40 font-semibold text-[var(--accent)]" : ""}>
                  {bid.freebiesValuePaise > 0 ? formatInrExact(bid.freebiesValuePaise) : "₹0"}
                </TableCell>
              );
            })}
          </TableRow>

          <TableRow>
            <TableCell className="font-medium">Hidden Charges Policy</TableCell>
            {topThree.map((bid) => (
              <TableCell key={bid.bidId}>
                <span className="inline-flex items-center gap-1 text-xs text-[var(--success)]">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{bid.noHiddenChargesAttested ? "Attested ₹0 Surprise" : "Unverified"}</span>
                </span>
              </TableCell>
            ))}
          </TableRow>

          <TableRow>
            <TableCell className="font-medium">Action</TableCell>
            {topThree.map((bid) => {
              const isConfirmedThis = alreadyConfirmedBidId === bid.bidId;
              return (
                <TableCell key={bid.bidId}>
                  {isConfirmedThis ? (
                    <Badge variant="success">
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>Confirmed Booking</span>
                    </Badge>
                  ) : (
                    <Button
                      size="sm"
                      variant={bid.rank === 1 ? "primary" : "secondary"}
                      disabled={poolState === "fulfilled" || Boolean(alreadyConfirmedBidId)}
                      onClick={() => {
                        setSelectedBid(bid);
                        setConsentChecked(false);
                        setError(null);
                      }}
                    >
                      Accept &amp; Unlock Dealer
                    </Button>
                  )}
                </TableCell>
              );
            })}
          </TableRow>
        </TableBody>
      </Table>

      <div className="space-y-3">
        {topThree.map((bid) => (
          <Card key={`${bid.bidId}-details`}>
            <CardHeader>
              <CardTitle className="text-base">
                #{bid.rank} {bid.dealerName} — Itemised On-Road Snapshot
              </CardTitle>
              {bid.terms ? <p className="text-xs text-[var(--muted)] mt-1">{bid.terms}</p> : null}
            </CardHeader>
            <CardContent>
              <PriceBreakdown
                title={`Full breakdown (valid until ${bid.validUntil})`}
                lines={bid.lineItems}
                discountPaise={bid.applicableDiscountPaise}
                netTotalPaise={bid.netOnRoadPaise}
                defaultOpen={bid.rank === 1}
              />
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={selectedBid !== null} onOpenChange={(o) => !o && setSelectedBid(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm award &amp; contact sharing consent</DialogTitle>
            <DialogDescription>
              Confirming locks your spot with {selectedBid?.dealerName} at{" "}
              {selectedBid ? formatInrExact(selectedBid.netOnRoadPaise) : ""}. You pay ₹0 to GroupDrive; booking takes place directly with the showroom.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 space-y-4 text-sm">
            <div className="space-y-2">
              <p className="font-medium text-[var(--text)]">Choose how this dealer may contact you:</p>
              <label className="flex items-start gap-2.5 rounded-[var(--r-sm)] border border-[var(--border)] p-3 cursor-pointer">
                <input
                  type="radio"
                  name="shareMode"
                  checked={shareMode === "masked_call"}
                  onChange={() => setShareMode("masked_call")}
                  className="mt-1 accent-[var(--accent)]"
                />
                <div>
                  <p className="font-medium flex items-center gap-1.5">
                    <PhoneCall className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>Masked virtual call bridge (Recommended)</span>
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    Dealership calls a bridged virtual number. Your real phone number stays hidden until you choose to reveal it at the showroom.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-2.5 rounded-[var(--r-sm)] border border-[var(--border)] p-3 cursor-pointer">
                <input
                  type="radio"
                  name="shareMode"
                  checked={shareMode === "direct"}
                  onChange={() => setShareMode("direct")}
                  className="mt-1 accent-[var(--accent)]"
                />
                <div>
                  <p className="font-medium flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-[var(--muted)]" aria-hidden="true" />
                    <span>Consented direct callback</span>
                  </p>
                  <p className="text-xs text-[var(--muted)]">
                    Share your phone number strictly with {selectedBid?.dealerName} for this booking, logged in the DPDP reveal ledger.
                  </p>
                </div>
              </label>
            </div>

            <label className="flex items-start gap-2 text-xs text-[var(--text)] cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
              />
              <span>
                I explicitly grant consent for {selectedBid?.dealerName} to contact me via{" "}
                {shareMode === "masked_call" ? "GroupDrive masked calling" : "direct callback"} strictly for booking this vehicle.
              </span>
            </label>

            {error ? <p className="text-xs text-[var(--danger)]">{error}</p> : null}

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setSelectedBid(null)}>
                Cancel
              </Button>
              <Button onClick={confirmSelection} disabled={submitting}>
                {submitting ? "Confirming..." : "Confirm & Unlock Dealer"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
