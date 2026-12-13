"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, CarFront } from "lucide-react";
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
import type { CatalogModelView } from "@/lib/queries/catalog";
import { CarMediaFrame } from "./CarMediaFrame";

interface BrandGroup {
  slug: string;
  name: string;
  models: CatalogModelView[];
  minOnRoadPaise: number;
  activePoolCount: number;
}

export function BrandShowcase({
  cityName,
  models,
}: {
  cityName: string;
  models: CatalogModelView[];
}) {
  const [selectedBrandSlug, setSelectedBrandSlug] = React.useState<string | null>(null);

  const brandGroups = React.useMemo<BrandGroup[]>(() => {
    const map = new Map<string, BrandGroup>();
    for (const model of models) {
      const existing = map.get(model.brandSlug);
      if (existing) {
        existing.models.push(model);
        existing.minOnRoadPaise = Math.min(existing.minOnRoadPaise, model.minOnRoadPaise);
        existing.activePoolCount += model.openPoolCount;
      } else {
        map.set(model.brandSlug, {
          slug: model.brandSlug,
          name: model.brandName,
          models: [model],
          minOnRoadPaise: model.minOnRoadPaise,
          activePoolCount: model.openPoolCount,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (b.models.length !== a.models.length) return b.models.length - a.models.length;
      return a.name.localeCompare(b.name);
    });
  }, [models]);

  const activeBrand = brandGroups.find((b) => b.slug === selectedBrandSlug) ?? null;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
        {brandGroups.map((brand) => (
          <button
            key={brand.slug}
            type="button"
            onClick={() => setSelectedBrandSlug(brand.slug)}
            className="group flex min-h-[104px] flex-col justify-between rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] p-3.5 text-left shadow-[var(--sh-1)] transition-[border-color,box-shadow] duration-150 hover:border-[var(--accent)] hover:shadow-[var(--sh-2)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-[var(--r-sm)] bg-[var(--surface-subtle)] text-xs font-semibold text-[var(--text)] group-hover:bg-[var(--accent-soft)] group-hover:text-[var(--accent)]">
                {brand.name.slice(0, 2).toUpperCase()}
              </span>
              {brand.activePoolCount > 0 ? (
                <span className="inline-flex items-center gap-1 rounded-[var(--r-sm)] bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--accent)] tabular-nums">
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                  {brand.activePoolCount} live
                </span>
              ) : null}
            </div>

            <div className="mt-2.5 space-y-0.5">
              <p className="truncate text-sm font-semibold text-[var(--text)] group-hover:text-[var(--accent)]">
                {brand.name}
              </p>
              <p className="text-[11px] text-[var(--muted)] tabular-nums">
                {brand.models.length} model{brand.models.length === 1 ? "" : "s"} · From{" "}
                {formatInrShort(brand.minOnRoadPaise)}
              </p>
            </div>
          </button>
        ))}
      </div>

      <Dialog
        open={Boolean(activeBrand)}
        onOpenChange={(open) => {
          if (!open) setSelectedBrandSlug(null);
        }}
      >
        <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
          {activeBrand ? (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="accent">
                    {activeBrand.models.length} model{activeBrand.models.length === 1 ? "" : "s"}
                  </Badge>
                  <Badge variant="neutral">{cityName} on-road estimates</Badge>
                </div>
                <DialogTitle className="mt-1 text-xl">{activeBrand.name}</DialogTitle>
                <DialogDescription>
                  Select any model to inspect variant-level Maharashtra tax breakdowns or join an
                  open buyer cohort.
                </DialogDescription>
              </DialogHeader>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {activeBrand.models.map((model) => {
                  const fuels = Array.from(
                    new Set(model.variants.map((v) => v.fuel.toUpperCase()))
                  ).join(" / ");
                  const priceRange =
                    model.minOnRoadPaise < model.maxOnRoadPaise
                      ? `${formatInrShort(model.minOnRoadPaise)} – ${formatInrShort(model.maxOnRoadPaise)}`
                      : `From ${formatInrShort(model.minOnRoadPaise)}`;

                  return (
                    <article
                      key={model.id}
                      className="flex flex-col overflow-hidden rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface-subtle)]"
                    >
                      <Link href={`/cars/${model.slug}`} onClick={() => setSelectedBrandSlug(null)}>
                        <CarMediaFrame
                          modelSlug={model.slug}
                          alt={`${model.brandName} ${model.name}`}
                          className="aspect-[16/10]"
                        />
                      </Link>
                      <div className="flex flex-1 flex-col gap-2 p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-semibold text-[var(--text)]">
                              <Link
                                href={`/cars/${model.slug}`}
                                onClick={() => setSelectedBrandSlug(null)}
                                className="hover:text-[var(--accent)]"
                              >
                                {model.name}
                              </Link>
                            </h3>
                            <p className="text-[11px] text-[var(--muted)]">
                              {model.segment} · {fuels} · {model.variants.length} trim
                              {model.variants.length === 1 ? "" : "s"}
                            </p>
                          </div>
                          {model.activePool ? (
                            <Badge variant="accent" className="shrink-0 tabular-nums">
                              {model.activePool.memberCount} joined
                            </Badge>
                          ) : null}
                        </div>

                        <p className="text-sm font-semibold text-[var(--text)] tabular-nums">
                          {priceRange}
                        </p>

                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                          <Link
                            href={`/cars/${model.slug}`}
                            onClick={() => setSelectedBrandSlug(null)}
                            className="inline-flex min-h-9 items-center text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] hover:underline"
                          >
                            Variants &amp; pricing
                          </Link>
                          {model.activePool ? (
                            <Button size="sm" asChild>
                              <Link
                                href={`/pools/${model.activePool.slug}`}
                                onClick={() => setSelectedBrandSlug(null)}
                              >
                                Join pool
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            </Button>
                          ) : (
                            <Button size="sm" variant="secondary" asChild>
                              <Link
                                href={`/cars/${model.slug}`}
                                onClick={() => setSelectedBrandSlug(null)}
                              >
                                Explore trims
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </Link>
                            </Button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                <p className="flex items-center gap-1.5 text-xs text-[var(--muted)]">
                  <CarFront className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  ₹0 buyer fee · Identities remain hidden during bidding
                </p>
                <Button variant="secondary" size="sm" asChild>
                  <Link
                    href={`/cars?brand=${activeBrand.slug}`}
                    onClick={() => setSelectedBrandSlug(null)}
                  >
                    Filter {activeBrand.name} in Explorer
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
