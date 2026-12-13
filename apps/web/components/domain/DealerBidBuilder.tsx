"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { validateBidSubmission } from "@/lib/domain/bid-validation";
import { formatInrExact, paiseToRupees, rupeesToPaise } from "@/lib/money/inr";

export interface DealerPoolOption {
  id: string;
  title: string;
  state: string;
  memberCount: number;
  variants: Array<{
    id: string;
    name: string;
    exShowroomPaise: number;
    estimate: {
      rtoPaise: number;
      insurancePaise: number;
      tcsPaise: number;
      fastagPaise: number;
      totalOnRoadPaise: number;
    };
  }>;
}

export function DealerBidBuilder({ pools }: { pools: DealerPoolOption[] }) {
  const router = useRouter();
  const { pushToast } = useToast();

  const biddingPools = pools.filter((p) => p.state === "bidding");
  const [selectedPoolId, setSelectedPoolId] = React.useState(biddingPools[0]?.id ?? "");
  const activePool = biddingPools.find((p) => p.id === selectedPoolId) ?? biddingPools[0];
  const [selectedVariantId, setSelectedVariantId] = React.useState(
    activePool?.variants[0]?.id ?? ""
  );
  const activeVariant =
    activePool?.variants.find((v) => v.id === selectedVariantId) ?? activePool?.variants[0];

  const [exShowroomRupees, setExShowroomRupees] = React.useState(() =>
    activeVariant ? paiseToRupees(activeVariant.exShowroomPaise) : 1_200_000
  );
  const [rtoRupees, setRtoRupees] = React.useState(() =>
    activeVariant ? paiseToRupees(activeVariant.estimate.rtoPaise) : 144_000
  );
  const [insuranceRupees, setInsuranceRupees] = React.useState(() =>
    activeVariant ? paiseToRupees(activeVariant.estimate.insurancePaise) : 43_200
  );
  const [tcsRupees, setTcsRupees] = React.useState(() =>
    activeVariant ? paiseToRupees(activeVariant.estimate.tcsPaise) : 12_000
  );
  const [handlingRupees, setHandlingRupees] = React.useState(0);
  const [fastagRupees, setFastagRupees] = React.useState(600);
  const [freebiesValueRupees, setFreebiesValueRupees] = React.useState(3500);
  const [freebiesLabel, setFreebiesLabel] = React.useState("3D mats & mudflap kit");
  const [deliveryDays, setDeliveryDays] = React.useState(14);
  const [validUntil, setValidUntil] = React.useState("2026-12-31");
  const [terms, setTerms] = React.useState(
    "Applicable across active stock colours; buyers may opt for IRDAI self-insurance."
  );
  const [tier1Discount, setTier1Discount] = React.useState(30_000);
  const [tier2Discount, setTier2Discount] = React.useState(45_000);
  const [tier3Discount, setTier3Discount] = React.useState(60_000);
  const [attested, setAttested] = React.useState(false);
  const [errors, setErrors] = React.useState<string[]>([]);
  const [submitting, setSubmitting] = React.useState(false);

  const syncVariantDefaults = (poolId: string, varId: string) => {
    const p = biddingPools.find((x) => x.id === poolId);
    const v = p?.variants.find((x) => x.id === varId) ?? p?.variants[0];
    if (!v) return;
    setSelectedVariantId(v.id);
    setExShowroomRupees(paiseToRupees(v.exShowroomPaise));
    setRtoRupees(paiseToRupees(v.estimate.rtoPaise));
    setInsuranceRupees(paiseToRupees(v.estimate.insurancePaise));
    setTcsRupees(paiseToRupees(v.estimate.tcsPaise));
    setFastagRupees(paiseToRupees(v.estimate.fastagPaise));
  };

  if (biddingPools.length === 0) {
    return (
      <Card>
        <CardContent className="p-6 text-sm text-[var(--muted)]">
          No pools matching your city &amp; OEM authorisation are currently in the 72h <strong>bidding</strong> window. Once an open pool reaches minimum size and moves to bidding, the sealed bid composer unlocks here.
        </CardContent>
      </Card>
    );
  }

  const grossRupees =
    exShowroomRupees +
    rtoRupees +
    insuranceRupees +
    tcsRupees +
    handlingRupees +
    fastagRupees +
    freebiesValueRupees;

  const currentTierDiscount =
    (activePool?.memberCount ?? 0) >= 10
      ? tier3Discount
      : (activePool?.memberCount ?? 0) >= 5
        ? tier2Discount
        : tier1Discount;

  const netRupees = Math.max(0, grossRupees - currentTierDiscount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePool || !activeVariant) return;
    setErrors([]);

    const check = validateBidSubmission(
      {
        deliveryDays,
        validUntil: new Date(validUntil),
        noHiddenChargesAttested: attested,
        lineItems: [
          { kind: "ex_showroom", label: "Ex-Showroom", amountPaise: rupeesToPaise(exShowroomRupees), included: true },
          { kind: "rto", label: "RTO", amountPaise: rupeesToPaise(rtoRupees), included: true },
          { kind: "insurance", label: "Insurance", amountPaise: rupeesToPaise(insuranceRupees), included: true },
          { kind: "tcs", label: "TCS", amountPaise: rupeesToPaise(tcsRupees), included: true },
          { kind: "handling", label: "Handling", amountPaise: rupeesToPaise(handlingRupees), included: true },
          { kind: "fastag", label: "FASTag", amountPaise: rupeesToPaise(fastagRupees), included: true },
          { kind: "accessory", label: freebiesLabel, amountPaise: rupeesToPaise(freebiesValueRupees), included: true },
        ],
        tiers: [
          { minBuyers: 3, discountPaise: rupeesToPaise(tier1Discount) },
          { minBuyers: 5, discountPaise: rupeesToPaise(tier2Discount) },
          { minBuyers: 10, discountPaise: rupeesToPaise(tier3Discount) },
        ],
      },
      new Date(new Date().toISOString().slice(0, 10))
    );

    if (!check.ok) {
      setErrors(check.errors.map((err) => err.message));
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/dealer/bids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          poolId: activePool.id,
          variantId: activeVariant.id,
          deliveryDays,
          validUntil,
          terms,
          noHiddenChargesAttested: true,
          exShowroomRupees,
          rtoRupees,
          insuranceRupees,
          tcsRupees,
          handlingRupees,
          fastagRupees,
          freebiesValueRupees,
          freebiesLabel,
          tiers: [
            { minBuyers: 3, discountRupees: tier1Discount },
            { minBuyers: 5, discountRupees: tier2Discount },
            { minBuyers: 10, discountRupees: tier3Discount },
          ],
        }),
      });
      const json = (await res.json()) as { error?: string; errors?: Array<{ message: string }> };
      if (!res.ok) {
        setErrors(json.errors ? json.errors.map((x) => x.message) : [json.error ?? "Bid rejected"]);
        return;
      }
      pushToast({
        title: "Sealed bid submitted",
        description: "Hidden from competing dealers until pool award.",
        tone: "success",
      });
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Submit or Update Sealed Bid (Live On-Road Calculator)</CardTitle>
        <p className="text-xs text-[var(--muted)] mt-1">
          Competing dealers cannot inspect your pricing. Tiers must strictly increase as buyer count grows.
        </p>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Bidding Pool</Label>
              <Select
                value={activePool?.id ?? ""}
                onValueChange={(id) => {
                  setSelectedPoolId(id);
                  const nextPool = biddingPools.find((x) => x.id === id);
                  if (nextPool?.variants[0]) {
                    syncVariantDefaults(id, nextPool.variants[0].id);
                  }
                }}
              >
                <SelectTrigger aria-label="Bidding Pool">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {biddingPools.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.title} ({p.memberCount} buyers)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label>Anchor Reference Variant</Label>
              <Select
                value={activeVariant?.id ?? ""}
                onValueChange={(vid) => activePool && syncVariantDefaults(activePool.id, vid)}
              >
                <SelectTrigger aria-label="Reference Variant">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {activePool?.variants.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 tabular-nums">
            <div className="space-y-1">
              <Label htmlFor="bid-ex">Ex-Showroom (₹)</Label>
              <Input
                id="bid-ex"
                type="number"
                value={exShowroomRupees}
                onChange={(e) => setExShowroomRupees(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bid-rto">State RTO (₹)</Label>
              <Input
                id="bid-rto"
                type="number"
                value={rtoRupees}
                onChange={(e) => setRtoRupees(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bid-ins">1+3 Insurance (₹)</Label>
              <Input
                id="bid-ins"
                type="number"
                value={insuranceRupees}
                onChange={(e) => setInsuranceRupees(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bid-tcs">TCS 1% (₹)</Label>
              <Input
                id="bid-tcs"
                type="number"
                value={tcsRupees}
                onChange={(e) => setTcsRupees(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bid-handling">Handling Fee (Max ₹5,000)</Label>
              <Input
                id="bid-handling"
                type="number"
                value={handlingRupees}
                onChange={(e) => setHandlingRupees(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bid-fastag">FASTag (₹)</Label>
              <Input
                id="bid-fastag"
                type="number"
                value={fastagRupees}
                onChange={(e) => setFastagRupees(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 tabular-nums">
            <div className="space-y-1">
              <Label htmlFor="tier-3">3+ Buyers Discount (₹)</Label>
              <Input
                id="tier-3"
                type="number"
                value={tier1Discount}
                onChange={(e) => setTier1Discount(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="tier-5">5+ Buyers Discount (₹)</Label>
              <Input
                id="tier-5"
                type="number"
                value={tier2Discount}
                onChange={(e) => setTier2Discount(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="tier-10">10+ Buyers Discount (₹)</Label>
              <Input
                id="tier-10"
                type="number"
                value={tier3Discount}
                onChange={(e) => setTier3Discount(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor="bid-freebies-val">Included Accessories Value (₹)</Label>
              <Input
                id="bid-freebies-val"
                type="number"
                value={freebiesValueRupees}
                onChange={(e) => setFreebiesValueRupees(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bid-freebies-label">Accessories Description</Label>
              <Input
                id="bid-freebies-label"
                value={freebiesLabel}
                onChange={(e) => setFreebiesLabel(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bid-sla">Delivery SLA (days)</Label>
              <Input
                id="bid-sla"
                type="number"
                min={1}
                max={180}
                value={deliveryDays}
                onChange={(e) => setDeliveryDays(Number(e.target.value))}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="bid-valid">Valid Until</Label>
              <Input
                id="bid-valid"
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bid-terms">Bid Conditions &amp; Stock Notes</Label>
              <Input
                id="bid-terms"
                value={terms}
                onChange={(e) => setTerms(e.target.value)}
              />
            </div>
          </div>

          {/* Live Summary Banner */}
          <div className="rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface-subtle)] p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between tabular-nums">
            <div>
              <p className="text-xs text-[var(--muted)]">
                Live Calculated Net On-Road at Current Pool Size ({activePool?.memberCount ?? 0} buyers)
              </p>
              <p className="text-xl font-semibold text-[var(--accent)]">
                {formatInrExact(rupeesToPaise(netRupees))}
              </p>
            </div>
            {activeVariant ? (
              <div className="text-xs text-[var(--muted)]">
                GroupDrive MH Benchmark: {formatInrExact(activeVariant.estimate.totalOnRoadPaise)}
              </div>
            ) : null}
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[var(--text)] cursor-pointer">
            <input
              type="checkbox"
              checked={attested}
              onChange={(e) => setAttested(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
            />
            <span>
              I attest that no undisclosed mandatory accessories, administrative fees, or forced insurance tie-ins apply to this sealed bid.
            </span>
          </label>

          {errors.length > 0 ? (
            <ul role="alert" className="rounded-[var(--r-sm)] border border-[var(--danger)] bg-[var(--danger-soft)]/30 p-3 text-xs text-[var(--danger)] space-y-1">
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          ) : null}

          <Button type="submit" size="lg" disabled={submitting}>
            {submitting ? "Submitting Sealed Bid..." : "Lock & Submit Sealed Bid"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
