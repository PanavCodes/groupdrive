"use client";

import * as React from "react";
import { Calculator } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatInrExact, formatInrShort } from "@/lib/money/inr";
import type { CatalogVariantView } from "@/lib/queries/catalog";

const GROUP_TIER_OPTIONS = [
  { id: "tier5", label: "5+ Buyers (Min Pool)", bps: 220 },
  { id: "tier10", label: "10+ Buyers (Target)", bps: 320 },
  { id: "tier15", label: "15+ Buyers (Month-End)", bps: 420 },
] as const;

/**
 * Groupify & Carwow-inspired interactive MH on-road cost + illustrative group range explorer.
 * Always displays non-binding disclaimers cleanly per docs/07 content rules.
 */
export function ModelSavingsCalculator({
  cityName,
  variants,
}: {
  cityName: string;
  variants: CatalogVariantView[];
}) {
  const [selectedVariantId, setSelectedVariantId] = React.useState(variants[0]?.id ?? "");
  const [tierId, setTierId] = React.useState<(typeof GROUP_TIER_OPTIONS)[number]["id"]>("tier10");
  const [selfInsureSavings, setSelfInsureSavings] = React.useState(false);

  const variant = variants.find((v) => v.id === selectedVariantId) ?? variants[0];
  const tier = GROUP_TIER_OPTIONS.find((t) => t.id === tierId) ?? GROUP_TIER_OPTIONS[1];

  if (!variant) return null;

  const illustrativeDealerDiscountPaise = Math.round((variant.exShowroomPaise * tier.bps) / 10_000);
  const insuranceDeltaPaise = selfInsureSavings ? Math.round(variant.insurancePaise * 0.28) : 0;
  const totalIllustrativeDeltaPaise = illustrativeDealerDiscountPaise + insuranceDeltaPaise;
  const illustrativeTargetOnRoadPaise = Math.max(
    variant.exShowroomPaise,
    variant.estimatedOnRoadPaise - totalIllustrativeDeltaPaise
  );

  const taxSum = variant.rtoPaise + variant.insurancePaise + variant.tcsPaise + variant.fastagPaise;
  const exPct = Math.round((variant.exShowroomPaise / variant.estimatedOnRoadPaise) * 100);
  const taxPct = Math.max(1, 100 - exPct);

  return (
    <Card>
      <CardHeader className="space-y-1.5 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <CardTitle className="text-lg">
              {cityName} On-Road &amp; Pooled Range Estimator
            </CardTitle>
          </div>
          <Badge variant="neutral">Illustrative Range · Not a Quote</Badge>
        </div>
        <p className="text-xs text-[var(--muted)]">
          Inspect how Maharashtra taxes stack on your trim and model a conservative pooled savings target before joining.
        </p>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="calc-variant">Select Variant</Label>
            <Select value={variant.id} onValueChange={setSelectedVariantId}>
              <SelectTrigger id="calc-variant" aria-label="Select variant to estimate">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {variants.map((v) => (
                  <SelectItem key={v.id} value={v.id}>
                    {v.name} ({formatInrShort(v.estimatedOnRoadPaise)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Pool Volume Tier</Label>
            <div className="flex flex-wrap gap-1.5">
              {GROUP_TIER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTierId(opt.id)}
                  className={`rounded-[var(--r-sm)] px-2.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
                    tierId === opt.id
                      ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                      : "bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Clean visual Ex-Showroom vs Statutory Taxes split bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs tabular-nums text-[var(--muted)]">
            <span>Ex-Showroom ({exPct}%): {formatInrExact(variant.exShowroomPaise)}</span>
            <span>RTO + Ins. + TCS ({taxPct}%): {formatInrExact(taxSum)}</span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-subtle)] border border-[var(--border)]">
            <div className="bg-[var(--accent)]" style={{ width: `${exPct}%` }} />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--text)] cursor-pointer">
          <input
            type="checkbox"
            checked={selfInsureSavings}
            onChange={(e) => setSelfInsureSavings(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          <span>Compare self-arranged zero-dep insurance option (optional — zero forced dealer tie-in)</span>
        </label>

        <div className="grid gap-3 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface-subtle)] p-4 sm:grid-cols-3 tabular-nums">
          <div>
            <p className="text-[11px] text-[var(--muted)]">Est. Standard On-Road</p>
            <p className="mt-0.5 text-base font-semibold text-[var(--text)]">
              {formatInrExact(variant.estimatedOnRoadPaise)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--muted)]">Illustrative Group Target</p>
            <p className="mt-0.5 text-base font-semibold text-[var(--accent)]">
              {formatInrExact(illustrativeTargetOnRoadPaise)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-[var(--muted)]">Potential Delta Range</p>
            <p className="mt-0.5 text-base font-semibold text-[var(--accent)]">
              -{formatInrExact(totalIllustrativeDeltaPaise)}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
