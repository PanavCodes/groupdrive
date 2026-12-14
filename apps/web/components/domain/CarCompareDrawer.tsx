"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Scale, Trash2, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatInrShort } from "@/lib/money/inr";
import type { ValidatedCarCardViewModel } from "@/lib/catalog/card-view-model";
import { CarMediaFrame } from "./CarMediaFrame";

export function CarCompareDrawer({
  models,
  cityName,
  open,
  onOpenChange,
  onRemove,
  onClear,
}: {
  models: ValidatedCarCardViewModel[];
  cityName: string;
  open: boolean;
  onOpenChange: (next: boolean) => void;
  onRemove: (slug: string) => void;
  onClear: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <DialogTitle>Side-by-Side Comparison · {cityName}</DialogTitle>
            </div>
            {models.length > 0 ? (
              <Button type="button" size="sm" variant="ghost" onClick={onClear}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear all</span>
              </Button>
            ) : null}
          </div>
          <DialogDescription>
            Compare estimated Maharashtra on-road pricing, available powertrains, and active pool progress before picking one pool to join.
          </DialogDescription>
        </DialogHeader>

        {models.length === 0 ? (
          <p className="py-6 text-sm text-[var(--muted)]">
            Select up to 3 car models using the Compare button on any card to review them side by side.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] align-top">
                  <th className="w-36 py-3 pr-3 font-medium text-[var(--muted)]">Attribute</th>
                  {models.map((m) => (
                    <th key={m.id} className="min-w-[165px] py-3 px-2 align-top">
                      <div className="space-y-2">
                        <div className="relative overflow-hidden rounded-[var(--r-sm)] border border-[var(--border)]">
                          <CarMediaFrame
                            modelSlug={m.slug}
                            alt={`${m.brandName} ${m.name}`}
                            sizes="220px"
                            className="aspect-[16/10]"
                          />
                          <button
                            type="button"
                            onClick={() => onRemove(m.slug)}
                            aria-label={`Remove ${m.brandName} ${m.name} from comparison`}
                            className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-[var(--muted)]">{m.brandName}</p>
                          <p className="text-sm font-semibold text-[var(--text)]">{m.name}</p>
                        </div>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)] tabular-nums">
                <tr>
                  <th scope="row" className="py-2.5 pr-3 font-medium text-[var(--muted)]">
                    Est. {cityName} On-Road
                  </th>
                  {models.map((m) => (
                    <td key={m.id} className="py-2.5 px-2 font-semibold text-[var(--text)]">
                      {m.priceRangeText}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 pr-3 font-medium text-[var(--muted)]">
                    Ex-Showroom Starts
                  </th>
                  {models.map((m) => (
                    <td key={m.id} className="py-2.5 px-2 text-[var(--text)]">
                      {formatInrShort(m.minExShowroomPaise)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 pr-3 font-medium text-[var(--muted)]">
                    Body &amp; Segment
                  </th>
                  {models.map((m) => (
                    <td key={m.id} className="py-2.5 px-2 text-[var(--text)]">
                      {m.bodyType} · {m.segment}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 pr-3 font-medium text-[var(--muted)]">
                    Fuel Options
                  </th>
                  {models.map((m) => (
                    <td key={m.id} className="py-2.5 px-2 text-[var(--text)]">
                      {m.fuelSummary}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 pr-3 font-medium text-[var(--muted)]">
                    Transmissions
                  </th>
                  {models.map((m) => (
                    <td key={m.id} className="py-2.5 px-2 text-[var(--text)]">
                      {m.transmissionSummary}
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 pr-3 font-medium text-[var(--muted)]">
                    Seeded Variants
                  </th>
                  {models.map((m) => (
                    <td key={m.id} className="py-2.5 px-2 text-[var(--text)]">
                      {m.variantCount} trims
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-2.5 pr-3 font-medium text-[var(--muted)]">
                    Pool Status
                  </th>
                  {models.map((m) => (
                    <td key={m.id} className="py-2.5 px-2">
                      <Badge variant={m.statusBadge.kind === "open" ? "accent" : m.statusBadge.kind === "bidding" ? "warn" : "neutral"}>
                        {m.statusBadge.label}
                      </Badge>
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row" className="py-3 pr-3 font-medium text-[var(--muted)]">
                    Next Step
                  </th>
                  {models.map((m) => (
                    <td key={m.id} className="py-3 px-2">
                      <Button size="sm" asChild>
                        <Link href={m.activePool ? `/pools/${m.activePool.slug}` : `/cars/${m.slug}`}>
                          <span>{m.activePool ? "View Pool" : "Explore"}</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
