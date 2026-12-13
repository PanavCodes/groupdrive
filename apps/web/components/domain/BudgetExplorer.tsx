"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, RotateCcw, Search, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { formatInrExact, formatInrShort } from "@/lib/money/inr";
import type { CatalogModelView } from "@/lib/queries/catalog";
import { CarMediaFrame } from "./CarMediaFrame";

const ONE_LAKH_PAISE = 10_000_000;
const MIN_BUDGET_LAKHS = 6;
const MAX_BUDGET_LAKHS = 65;

const BUDGET_PRESETS = [
  { label: "Under ₹10L", value: 10 },
  { label: "Under ₹15L", value: 15 },
  { label: "Under ₹22L", value: 22 },
  { label: "Under ₹35L", value: 35 },
  { label: "All (₹65L+)", value: 65 },
];

type SortOption = "pools" | "price-asc" | "price-desc" | "trims";

function clampBudget(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(MAX_BUDGET_LAKHS, Math.max(MIN_BUDGET_LAKHS, Math.round(value)));
}

export function BudgetExplorer({
  cityName,
  models,
  compact = false,
  initialBudget,
  initialBrand = "all",
  initialBody = "all",
  initialFuel = "all",
  initialSort = "pools",
}: {
  cityName: string;
  models: CatalogModelView[];
  compact?: boolean;
  initialBudget?: number;
  initialBrand?: string;
  initialBody?: string;
  initialFuel?: string;
  initialSort?: SortOption;
}) {
  const defaultBudget = compact ? 18 : MAX_BUDGET_LAKHS;
  const resolvedInitialBudget = clampBudget(initialBudget, defaultBudget);
  const [budgetLakhs, setBudgetLakhs] = React.useState<number[]>([resolvedInitialBudget]);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [brandFilter, setBrandFilter] = React.useState(initialBrand);
  const [bodyFilter, setBodyFilter] = React.useState<string>(initialBody.toLowerCase());
  const [fuelFilter, setFuelFilter] = React.useState<string>(initialFuel.toLowerCase());
  const [sortBy, setSortBy] = React.useState<SortOption>(initialSort);
  const [onlyOpenPools, setOnlyOpenPools] = React.useState(false);

  const budgetMaxPaise = (budgetLakhs[0] ?? MAX_BUDGET_LAKHS) * ONE_LAKH_PAISE;
  const queryLower = searchQuery.trim().toLowerCase();

  const filtered = React.useMemo(() => {
    const matches = models.filter((m) => {
      if (m.minOnRoadPaise > budgetMaxPaise) return false;
      if (brandFilter !== "all" && m.brandSlug !== brandFilter) return false;
      if (bodyFilter !== "all" && m.bodyType.toLowerCase() !== bodyFilter) return false;
      if (onlyOpenPools && m.openPoolCount === 0) return false;
      if (queryLower && !`${m.brandName} ${m.name} ${m.segment}`.toLowerCase().includes(queryLower)) {
        return false;
      }
      if (
        fuelFilter !== "all" &&
        !m.variants.some((v) => v.fuel.toLowerCase() === fuelFilter && v.estimatedOnRoadPaise <= budgetMaxPaise)
      ) {
        return false;
      }
      return true;
    });

    return [...matches].sort((a, b) => {
      if (sortBy === "price-asc") {
        return a.minOnRoadPaise - b.minOnRoadPaise;
      }
      if (sortBy === "price-desc") {
        return b.minOnRoadPaise - a.minOnRoadPaise;
      }
      if (sortBy === "trims") {
        if (b.variants.length !== a.variants.length) return b.variants.length - a.variants.length;
        return a.minOnRoadPaise - b.minOnRoadPaise;
      }
      // Default ("pools"): prioritize active buyer cohorts first, then lower entry price.
      const aActive = a.activePool ? 1 : 0;
      const bActive = b.activePool ? 1 : 0;
      if (aActive !== bActive) return bActive - aActive;
      const memberDiff = (b.activePool?.memberCount ?? 0) - (a.activePool?.memberCount ?? 0);
      if (memberDiff !== 0) return memberDiff;
      return a.minOnRoadPaise - b.minOnRoadPaise;
    });
  }, [models, budgetMaxPaise, brandFilter, bodyFilter, fuelFilter, onlyOpenPools, queryLower, sortBy]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    brandFilter !== "all" ||
    bodyFilter !== "all" ||
    fuelFilter !== "all" ||
    sortBy !== "pools" ||
    onlyOpenPools ||
    budgetLakhs[0] !== defaultBudget;

  const resetAllFilters = () => {
    setBudgetLakhs([MAX_BUDGET_LAKHS]);
    setSearchQuery("");
    setBrandFilter("all");
    setBodyFilter("all");
    setFuelFilter("all");
    setSortBy("pools");
    setOnlyOpenPools(false);
  };

  const displayedModels = compact ? filtered.slice(0, 6) : filtered;
  const activeBudget = budgetLakhs[0] ?? MAX_BUDGET_LAKHS;
  const exploreBudgetHref = `/cars?budget=${activeBudget}${fuelFilter !== "all" ? `&fuel=${fuelFilter}` : ""}`;

  return (
    <div className="space-y-5">
      <div className="space-y-4 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5 shadow-[var(--sh-1)]">
        <div className="grid gap-4 md:grid-cols-12 md:items-center">
          <div className="space-y-2.5 md:col-span-9">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Label className="text-xs uppercase tracking-wide text-[var(--muted)]">
                On-road budget ceiling · {cityName}
              </Label>
              <span className="text-lg sm:text-xl font-semibold text-[var(--accent)] tabular-nums">
                {activeBudget >= MAX_BUDGET_LAKHS
                  ? `All budgets (₹${MAX_BUDGET_LAKHS}L+)`
                  : `Up to ₹${activeBudget} lakh on-road`}
              </span>
            </div>
            <Slider
              value={budgetLakhs}
              onValueChange={setBudgetLakhs}
              min={MIN_BUDGET_LAKHS}
              max={MAX_BUDGET_LAKHS}
              step={1}
              aria-label="Maximum on-road budget in lakhs"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <div className="flex flex-wrap gap-1.5">
                {BUDGET_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    aria-pressed={activeBudget === preset.value}
                    onClick={() => setBudgetLakhs([preset.value])}
                    className={`min-h-10 rounded-[var(--r-sm)] px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                      activeBudget === preset.value
                        ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                        : "bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[var(--muted)] tabular-nums">
                ₹{MIN_BUDGET_LAKHS}L – ₹{MAX_BUDGET_LAKHS}L+
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] px-3.5 py-3 md:col-span-3 md:flex-col md:items-end md:justify-center">
            <span className="text-xs text-[var(--muted)]">Matching inventory</span>
            <span className="text-sm font-semibold tabular-nums text-[var(--text)]">
              {filtered.length} model{filtered.length === 1 ? "" : "s"} in budget
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-medium text-[var(--muted)]">Fuel:</span>
            {["all", "petrol", "diesel", "cng", "hybrid", "ev"].map((fuel) => (
              <button
                key={fuel}
                type="button"
                aria-pressed={fuelFilter === fuel}
                onClick={() => setFuelFilter(fuel)}
                className={`min-h-9 rounded-[var(--r-sm)] px-2.5 py-1.5 font-medium cursor-pointer transition-colors ${
                  fuelFilter === fuel
                    ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                    : "bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
                }`}
              >
                {fuel === "all" ? "All" : fuel.toUpperCase()}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-medium text-[var(--muted)]">Sort:</span>
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
              <SelectTrigger className="min-h-9 w-[175px]" aria-label="Sort matching cars">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pools">Active pools first</SelectItem>
                <SelectItem value="price-asc">Price: Low to High</SelectItem>
                <SelectItem value="price-desc">Price: High to Low</SelectItem>
                <SelectItem value="trims">Most variants</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {!compact ? (
          <div className="space-y-3 border-t border-[var(--border)] pt-3.5 text-xs">
            <div className="grid gap-2.5 sm:grid-cols-12 sm:items-center">
              <div className="sm:col-span-5 relative">
                <Label htmlFor="explorer-search" className="sr-only">
                  Search car model or brand
                </Label>
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--muted)]"
                  aria-hidden="true"
                />
                <Input
                  id="explorer-search"
                  placeholder="Search brand or model"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 h-10 text-sm"
                />
              </div>

              <div className="sm:col-span-7 flex flex-wrap items-center gap-2 sm:justify-end">
                <Select value={brandFilter} onValueChange={setBrandFilter}>
                  <SelectTrigger className="min-h-10 w-full sm:w-[180px]" aria-label="Filter by brand">
                    <SelectValue placeholder="All brands" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All brands</SelectItem>
                    {Array.from(new Map(models.map((model) => [model.brandSlug, model.brandName])).entries())
                      .sort((a, b) => a[1].localeCompare(b[1]))
                      .map(([slug, name]) => (
                        <SelectItem key={slug} value={slug}>
                          {name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                <button
                  type="button"
                  aria-pressed={onlyOpenPools}
                  onClick={() => setOnlyOpenPools((prev) => !prev)}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-[var(--r-sm)] px-3 py-2 font-medium cursor-pointer transition-colors ${
                    onlyOpenPools
                      ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                      : "border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Open Pools Only</span>
                </button>
                {hasActiveFilters ? (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="inline-flex min-h-10 items-center gap-1 rounded-[var(--r-sm)] px-2.5 py-2 font-medium text-[var(--muted)] hover:text-[var(--text)] cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Clear</span>
                  </button>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[var(--muted)] font-medium mr-1">Body:</span>
              {["all", "suv", "sedan", "hatchback", "mpv"].map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={bodyFilter === type}
                  onClick={() => setBodyFilter(type)}
                  className={`min-h-9 rounded-[var(--r-sm)] px-2.5 py-1.5 font-medium cursor-pointer transition-colors ${
                    bodyFilter === type
                      ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                      : "bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
                  }`}
                >
                  {type === "all" ? "All" : type.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>

      {displayedModels.length === 0 ? (
        <EmptyState
          title="No models match under this filter"
          description="Increase your on-road budget ceiling or clear search, fuel, or open-pool filters."
          action={
            <Button size="sm" variant="secondary" onClick={resetAllFilters}>
              Reset All Filters
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {displayedModels.map((model, index) => {
              const variantsInBudget = model.variants.filter(
                (v) => v.estimatedOnRoadPaise <= budgetMaxPaise
              ).length;
              const fuelList = Array.from(
                new Set(model.variants.map((v) => v.fuel.toUpperCase()))
              ).join(" / ");
              const transList = Array.from(
                new Set(model.variants.map((v) => v.transmission))
              ).join(" · ");
              const priceRangeText =
                model.minOnRoadPaise < model.maxOnRoadPaise
                  ? `${formatInrShort(model.minOnRoadPaise)} – ${formatInrShort(model.maxOnRoadPaise)}`
                  : `From ${formatInrShort(model.minOnRoadPaise)}`;

              return (
                <article
                  key={model.id}
                  className="group flex min-w-0 flex-col overflow-hidden rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--sh-1)] transition-[border-color,box-shadow] duration-150 hover:border-[var(--border-strong)] hover:shadow-[var(--sh-2)]"
                >
                  <div className="relative">
                    <Link
                      href={`/cars/${model.slug}`}
                      aria-label={`Explore ${model.brandName} ${model.name}`}
                      className="block focus-visible:outline-offset-[-2px]"
                    >
                      <CarMediaFrame
                        modelSlug={model.slug}
                        alt={`${model.brandName} ${model.name}`}
                        priority={index < 3}
                        className="aspect-[16/10]"
                      />
                    </Link>
                    {model.activePool ? (
                      <span className="pointer-events-none absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent)] shadow-[var(--sh-1)] tabular-nums">
                        <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                        {model.activePool.memberCount} joined
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
                      <span className="font-medium">{model.brandName}</span>
                      <span>{model.segment}</span>
                    </div>

                    <h2 className="mt-1 text-lg font-semibold text-[var(--text)]">
                      <Link href={`/cars/${model.slug}`} className="transition-colors hover:text-[var(--accent)]">
                        {model.brandName} {model.name}
                      </Link>
                    </h2>
                    <p className="mt-0.5 text-xs text-[var(--muted)]">
                      {fuelList} <span aria-hidden="true">·</span> {transList}
                    </p>

                    <div className="mt-3.5 border-t border-[var(--border)] pt-3 tabular-nums">
                      <div className="flex items-baseline justify-between gap-2">
                        <p
                          className="text-sm sm:text-base font-semibold text-[var(--text)]"
                          title={`Exact base variant estimate: ${formatInrExact(model.minOnRoadPaise)}`}
                        >
                          {priceRangeText}
                        </p>
                        <span className="shrink-0 text-xs font-medium text-[var(--accent)]">
                          {variantsInBudget}/{model.variants.length} trims
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                        Est. {cityName} on-road (ex-showroom {formatInrShort(model.minExShowroomPaise)}+)
                      </p>
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3.5">
                      {model.activePool ? (
                        <>
                          <Link
                            href={`/cars/${model.slug}`}
                            className="inline-flex min-h-9 items-center text-xs font-medium text-[var(--muted)] hover:text-[var(--text)] hover:underline"
                          >
                            Variants &amp; pricing
                          </Link>
                          <Link
                            href={`/pools/${model.activePool.slug}`}
                            className="inline-flex min-h-9 items-center gap-1 rounded-[var(--r-sm)] bg-[var(--accent-soft)] px-2.5 py-1.5 text-xs font-semibold text-[var(--accent)] transition-opacity hover:opacity-90"
                          >
                            <span>
                              {model.activePool.state === "bidding" ? "View sealed bids" : "Join pool"}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </>
                      ) : (
                        <>
                          <span className="text-xs text-[var(--muted)]">No pool open yet</span>
                          <Link
                            href={`/cars/${model.slug}`}
                            className="inline-flex min-h-9 items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                          >
                            <span>View model</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {compact && filtered.length > displayedModels.length ? (
            <div className="flex justify-center pt-1">
              <Button variant="secondary" asChild>
                <Link href={exploreBudgetHref}>
                  Explore all {filtered.length} matching models{" "}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
