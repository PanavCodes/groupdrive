"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Scale,
  Search,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { useToast } from "@/components/ui/toast";
import { filterValidModelCards, type ValidatedCarCardViewModel } from "@/lib/catalog/card-view-model";
import {
  BODY_FILTERS,
  BUDGET_BRACKETS,
  FUEL_FILTERS,
  MAX_BUDGET_LAKHS,
  MIN_BUDGET_LAKHS,
  ONE_LAKH_PAISE,
  SLIDER_TICK_LABELS,
  clampBudgetLakhs,
  computeFuelCounts,
  filterAndSortCards,
  lakhsToSliderPos,
  parseFuelParam,
  serializeExplorerQuery,
  sliderPosToLakhs,
  suggestHigherBudget,
  type ExplorerFilterState,
  type SortOption,
} from "@/lib/catalog/explorer-logic";
import type { CatalogModelView } from "@/lib/queries/catalog";
import { CarCompareDrawer } from "./CarCompareDrawer";
import { CarMediaFrame } from "./CarMediaFrame";

export function BudgetExplorer({
  cityName,
  models,
  compact = false,
  initialBudget,
  initialBrand = "all",
  initialBody = "all",
  initialFuel = "all",
  initialSort = "pools",
  initialOpenPoolsOnly = false,
  initialQuery = "",
}: {
  cityName: string;
  models: CatalogModelView[];
  compact?: boolean;
  initialBudget?: number;
  initialBrand?: string;
  initialBody?: string;
  initialFuel?: string;
  initialSort?: SortOption;
  initialOpenPoolsOnly?: boolean;
  initialQuery?: string;
}) {
  const pathname = usePathname();
  const { pushToast } = useToast();
  const syncUrl = !compact;
  const defaultBudget = compact ? 18 : MAX_BUDGET_LAKHS;
  const initialLimit = compact ? 3 : 9;

  const validatedCards = React.useMemo(
    () => filterValidModelCards(models, cityName),
    [models, cityName]
  );

  const [budgetLakhs, setBudgetLakhs] = React.useState<number>(() =>
    clampBudgetLakhs(initialBudget, defaultBudget)
  );
  const [searchQuery, setSearchQuery] = React.useState(initialQuery);
  const [brandSlug, setBrandSlug] = React.useState(initialBrand);
  const [bodyType, setBodyType] = React.useState(initialBody.toLowerCase());
  const [fuels, setFuels] = React.useState<string[]>(() => parseFuelParam(initialFuel));
  const [sortBy, setSortBy] = React.useState<SortOption>(initialSort);
  const [onlyOpenPools, setOnlyOpenPools] = React.useState(initialOpenPoolsOnly);
  const [expandedAll, setExpandedAll] = React.useState(false);
  const [mobileSheetOpen, setMobileSheetOpen] = React.useState(false);
  const [compareSlugs, setCompareSlugs] = React.useState<string[]>([]);
  const [compareOpen, setCompareOpen] = React.useState(false);

  const currentState: ExplorerFilterState = React.useMemo(
    () => ({
      budgetLakhs,
      searchQuery,
      brandSlug,
      bodyType,
      fuels,
      sortBy,
      onlyOpenPools,
    }),
    [budgetLakhs, searchQuery, brandSlug, bodyType, fuels, sortBy, onlyOpenPools]
  );

  const commitUrl = React.useCallback(
    (nextState: ExplorerFilterState) => {
      if (!syncUrl || typeof window === "undefined") return;
      const qs = serializeExplorerQuery(nextState, defaultBudget);
      const nextHref = `${pathname}${qs}`;
      if (`${window.location.pathname}${window.location.search}` !== nextHref) {
        window.history.pushState(null, "", nextHref);
      }
    },
    [syncUrl, pathname, defaultBudget]
  );

  const applyUpdate = React.useCallback(
    (patch: Partial<ExplorerFilterState>, pushHistory = true) => {
      const next: ExplorerFilterState = {
        budgetLakhs: patch.budgetLakhs ?? budgetLakhs,
        searchQuery: patch.searchQuery ?? searchQuery,
        brandSlug: patch.brandSlug ?? brandSlug,
        bodyType: patch.bodyType ?? bodyType,
        fuels: patch.fuels ?? fuels,
        sortBy: patch.sortBy ?? sortBy,
        onlyOpenPools: patch.onlyOpenPools ?? onlyOpenPools,
      };
      setBudgetLakhs(next.budgetLakhs);
      setSearchQuery(next.searchQuery);
      setBrandSlug(next.brandSlug);
      setBodyType(next.bodyType);
      setFuels(next.fuels);
      setSortBy(next.sortBy);
      setOnlyOpenPools(next.onlyOpenPools);
      setExpandedAll(false);
      if (pushHistory) {
        commitUrl(next);
      }
    },
    [budgetLakhs, searchQuery, brandSlug, bodyType, fuels, sortBy, onlyOpenPools, commitUrl]
  );

  // Restore explorer filters cleanly when browser Back/Forward triggers popstate
  React.useEffect(() => {
    if (!syncUrl || typeof window === "undefined") return;
    const onPopState = () => {
      const sp = new URLSearchParams(window.location.search);
      const b = sp.get("budget") ? Number(sp.get("budget")) : undefined;
      const sortParam = sp.get("sort");
      const restoredSort: SortOption =
        sortParam === "price-asc" ||
        sortParam === "price-desc" ||
        sortParam === "trims" ||
        sortParam === "buyers"
          ? sortParam
          : "pools";

      setBudgetLakhs(clampBudgetLakhs(b, defaultBudget));
      setBrandSlug(sp.get("brand") ?? "all");
      setBodyType((sp.get("body") ?? "all").toLowerCase());
      setFuels(parseFuelParam(sp.get("fuel")));
      setSortBy(restoredSort);
      setOnlyOpenPools(sp.get("pools") === "1");
      setSearchQuery(sp.get("q") ?? "");
      setExpandedAll(false);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [syncUrl, defaultBudget]);

  const filtered = React.useMemo(
    () => filterAndSortCards(validatedCards, currentState),
    [validatedCards, currentState]
  );

  const fuelCounts = React.useMemo(
    () =>
      computeFuelCounts(validatedCards, {
        budgetLakhs,
        searchQuery,
        brandSlug,
        bodyType,
        onlyOpenPools,
      }),
    [validatedCards, budgetLakhs, searchQuery, brandSlug, bodyType, onlyOpenPools]
  );

  const matchedBrandsCount = React.useMemo(
    () => new Set(filtered.map((c) => c.brandSlug)).size,
    [filtered]
  );
  const openPoolMatchesCount = React.useMemo(
    () => filtered.filter((c) => c.openPoolCount > 0).length,
    [filtered]
  );

  const higherBudgetSuggestion = React.useMemo(
    () => (filtered.length === 0 ? suggestHigherBudget(validatedCards, currentState) : null),
    [filtered.length, validatedCards, currentState]
  );

  const brandOptions = React.useMemo(
    () =>
      Array.from(new Map(validatedCards.map((m) => [m.brandSlug, m.brandName])).entries()).sort(
        (a, b) => a[1].localeCompare(b[1])
      ),
    [validatedCards]
  );

  const sliderPos = React.useMemo(() => lakhsToSliderPos(budgetLakhs), [budgetLakhs]);
  const budgetMaxPaise = budgetLakhs * ONE_LAKH_PAISE;
  const sliderAriaValueText =
    budgetLakhs >= MAX_BUDGET_LAKHS
      ? `All budgets above Rs ${MAX_BUDGET_LAKHS} lakh on-road in ${cityName}`
      : `Rs ${budgetLakhs} lakh on-road in ${cityName}`;

  const toggleFuelChip = (fuel: string) => {
    const nextFuels = fuels.includes(fuel)
      ? fuels.filter((f) => f !== fuel)
      : [...fuels, fuel];
    applyUpdate({ fuels: nextFuels });
  };

  const resetAllFilters = () => {
    applyUpdate({
      budgetLakhs: MAX_BUDGET_LAKHS,
      searchQuery: "",
      brandSlug: "all",
      bodyType: "all",
      fuels: [],
      sortBy: "pools",
      onlyOpenPools: false,
    });
  };

  const toggleCompare = (slug: string, label: string) => {
    setCompareSlugs((prev) => {
      if (prev.includes(slug)) {
        return prev.filter((s) => s !== slug);
      }
      if (prev.length >= 3) {
        pushToast({
          title: "Compare supports up to 3 models",
          description: `Remove one model before adding ${label}.`,
          tone: "info",
        });
        return prev;
      }
      return [...prev, slug];
    });
  };

  const compareModels = React.useMemo(
    () =>
      compareSlugs
        .map((s) => validatedCards.find((m) => m.slug === s))
        .filter((m): m is ValidatedCarCardViewModel => Boolean(m)),
    [compareSlugs, validatedCards]
  );

  const activeFilterChipsCount =
    fuels.length +
    (brandSlug !== "all" ? 1 : 0) +
    (bodyType !== "all" ? 1 : 0) +
    (onlyOpenPools ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const hasActiveFilters =
    activeFilterChipsCount > 0 || sortBy !== "pools" || budgetLakhs !== defaultBudget;

  const displayedModels = expandedAll ? filtered : filtered.slice(0, initialLimit);
  const fullCatalogHref = `/cars${serializeExplorerQuery(currentState, MAX_BUDGET_LAKHS)}`;

  return (
    <div className="space-y-5">
      {/* Main Budget & Filter Control Panel */}
      <div className="space-y-4 rounded-[var(--r-lg)] border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6">
        <div className="grid gap-4 md:grid-cols-12 md:items-center">
          <div className="space-y-2.5 md:col-span-9">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <Label className="text-xs uppercase tracking-wide text-[var(--muted)]">
                Your on-road budget
              </Label>
              <span className="price text-2xl text-[var(--text)] sm:text-3xl">
                {budgetLakhs >= MAX_BUDGET_LAKHS ? "Any budget" : `Up to ₹${budgetLakhs} lakh`}
              </span>
            </div>

            <Slider
              value={[sliderPos]}
              onValueChange={(vals) => {
                const mapped = sliderPosToLakhs(vals[0] ?? 100);
                setBudgetLakhs(mapped);
              }}
              onValueCommit={(vals) => {
                const mapped = sliderPosToLakhs(vals[0] ?? 100);
                commitUrl({ ...currentState, budgetLakhs: mapped });
              }}
              min={0}
              max={100}
              step={1}
              aria-label="Maximum on-road budget in lakhs"
              ariaValueText={sliderAriaValueText}
            />

            {/* Non-linear scale tick labels */}
            <div className="relative flex items-center justify-between text-[11px] font-medium text-[var(--muted)] tabular-nums">
              {SLIDER_TICK_LABELS.map((tick) => (
                <button
                  key={tick.label}
                  type="button"
                  onClick={() => applyUpdate({ budgetLakhs: sliderPosToLakhs(tick.pos) })}
                  className="hover:text-[var(--text)] focus-visible:outline-2 focus-visible:outline-[var(--accent)] cursor-pointer rounded px-1"
                >
                  {tick.label}
                </button>
              ))}
            </div>

            {/* 8 Single-Select Bracket Chips */}
            <div
              role="group"
              aria-label="Budget brackets"
              className="flex flex-wrap gap-1.5 pt-1"
            >
              {BUDGET_BRACKETS.map((preset) => {
                const isSelected = budgetLakhs === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => applyUpdate({ budgetLakhs: preset.value })}
                    className={`min-h-11 sm:min-h-9 rounded-[var(--r-sm)] px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                      isSelected
                        ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                        : "bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            aria-live="polite"
            className="flex flex-col justify-center gap-1 rounded-[var(--r-sm)] border border-[var(--border)] bg-[var(--surface-subtle)] px-4 py-3.5 md:col-span-3"
          >
            <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--muted)]">
              Matching cars
            </span>
            <p className="text-sm font-semibold tabular-nums text-[var(--text)]">
              {filtered.length} car{filtered.length === 1 ? "" : "s"} across{" "}
              {matchedBrandsCount} brand{matchedBrandsCount === 1 ? "" : "s"}
            </p>
            <p className="text-xs font-medium tabular-nums text-[var(--accent)]">
              {openPoolMatchesCount} with an open pool
            </p>
          </div>
        </div>

        {/* Desktop & Tablet Fuel Multi-Select + Sort */}
        <div className="hidden md:flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 text-xs">
          <div role="group" aria-label="Filter by fuel type" className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 font-medium text-[var(--muted)]">Fuel:</span>
            <button
              type="button"
              aria-pressed={fuels.length === 0}
              onClick={() => applyUpdate({ fuels: [] })}
              className={`min-h-9 rounded-[var(--r-sm)] px-2.5 py-1.5 font-medium cursor-pointer transition-colors ${
                fuels.length === 0
                  ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                  : "bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
              }`}
            >
              All ({fuelCounts.all ?? 0})
            </button>
            {FUEL_FILTERS.map((fuel) => {
              const selected = fuels.includes(fuel);
              return (
                <button
                  key={fuel}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleFuelChip(fuel)}
                  className={`min-h-9 rounded-[var(--r-sm)] px-2.5 py-1.5 font-medium cursor-pointer transition-colors tabular-nums ${
                    selected
                      ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                      : "bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
                  }`}
                >
                  {fuel.toUpperCase()} ({fuelCounts[fuel] ?? 0})
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-medium text-[var(--muted)]">Sort:</span>
            <Select
              value={sortBy}
              onValueChange={(v) => applyUpdate({ sortBy: v as SortOption })}
            >
              <SelectTrigger className="min-h-9 w-[190px]" aria-label="Sort matching cars">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pools">Open pools first</SelectItem>
                <SelectItem value="buyers">Most buyers joined</SelectItem>
                <SelectItem value="price-asc">Price: Low to High</SelectItem>
                <SelectItem value="price-desc">Price: High to Low</SelectItem>
                <SelectItem value="trims">Most variants</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Search input visible across all viewports when on full /cars explorer */}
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
                  placeholder="Search brand, model, or segment"
                  value={searchQuery}
                  onChange={(e) => applyUpdate({ searchQuery: e.target.value }, false)}
                  onBlur={() => commitUrl(currentState)}
                  className="pl-8 h-10 text-sm"
                />
              </div>

              <div className="hidden md:flex sm:col-span-7 flex-wrap items-center gap-2 sm:justify-end">
                <Select
                  value={brandSlug}
                  onValueChange={(v) => applyUpdate({ brandSlug: v })}
                >
                  <SelectTrigger className="min-h-10 w-full sm:w-[180px]" aria-label="Filter by brand">
                    <SelectValue placeholder="All brands" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All brands</SelectItem>
                    {brandOptions.map(([slug, name]) => (
                      <SelectItem key={slug} value={slug}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <button
                  type="button"
                  aria-pressed={onlyOpenPools}
                  onClick={() => applyUpdate({ onlyOpenPools: !onlyOpenPools })}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-[var(--r-sm)] px-3 py-2 font-medium cursor-pointer transition-colors ${
                    onlyOpenPools
                      ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                      : "border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Only with open pools</span>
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

            <div className="hidden md:flex flex-wrap items-center gap-1.5">
              <span className="text-[var(--muted)] font-medium mr-1">Body:</span>
              {BODY_FILTERS.map((type) => (
                <button
                  key={type}
                  type="button"
                  aria-pressed={bodyType === type}
                  onClick={() => applyUpdate({ bodyType: type })}
                  className={`min-h-9 rounded-[var(--r-sm)] px-2.5 py-1.5 font-medium cursor-pointer transition-colors ${
                    bodyType === type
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

      {/* Sticky Compact Mobile Filter Bar + Bottom Sheet */}
      <div className="md:hidden sticky top-[57px] z-20 -mx-1 rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] px-3 py-2 shadow-[var(--sh-1)] flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tabular-nums text-[var(--text)]">
          {filtered.length} matching ·{" "}
          <span className="text-[var(--accent)]">
            {budgetLakhs >= MAX_BUDGET_LAKHS ? `₹${MIN_BUDGET_LAKHS}L–₹${MAX_BUDGET_LAKHS}L+` : `≤ ₹${budgetLakhs}L`}
          </span>
        </span>
        <Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
          <SheetTrigger asChild>
            <Button type="button" size="sm" variant="secondary" className="min-h-11 px-3">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Fuel &amp; Sort{activeFilterChipsCount > 0 ? ` (${activeFilterChipsCount})` : ""}
              </span>
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="space-y-4">
            <SheetTitle>Filter &amp; Sort {cityName} Cars</SheetTitle>

            <div className="space-y-2">
              <p className="text-xs font-medium text-[var(--muted)]">Fuel Type (multi-select)</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={fuels.length === 0}
                  onClick={() => applyUpdate({ fuels: [] })}
                  className={`min-h-11 rounded-[var(--r-sm)] px-3 py-2 text-xs font-medium cursor-pointer ${
                    fuels.length === 0
                      ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                      : "bg-[var(--surface-subtle)] text-[var(--text)]"
                  }`}
                >
                  All ({fuelCounts.all ?? 0})
                </button>
                {FUEL_FILTERS.map((fuel) => (
                  <button
                    key={fuel}
                    type="button"
                    aria-pressed={fuels.includes(fuel)}
                    onClick={() => toggleFuelChip(fuel)}
                    className={`min-h-11 rounded-[var(--r-sm)] px-3 py-2 text-xs font-medium cursor-pointer tabular-nums ${
                      fuels.includes(fuel)
                        ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                        : "bg-[var(--surface-subtle)] text-[var(--text)]"
                    }`}
                  >
                    {fuel.toUpperCase()} ({fuelCounts[fuel] ?? 0})
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mobile-sort-select">Sort order</Label>
              <Select
                value={sortBy}
                onValueChange={(v) => applyUpdate({ sortBy: v as SortOption })}
              >
                <SelectTrigger id="mobile-sort-select" className="min-h-11 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pools">Open pools first</SelectItem>
                  <SelectItem value="buyers">Most buyers joined</SelectItem>
                  <SelectItem value="price-asc">Price: Low to High</SelectItem>
                  <SelectItem value="price-desc">Price: High to Low</SelectItem>
                  <SelectItem value="trims">Most variants</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {!compact ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="mobile-brand-select">Brand</Label>
                  <Select
                    value={brandSlug}
                    onValueChange={(v) => applyUpdate({ brandSlug: v })}
                  >
                    <SelectTrigger id="mobile-brand-select" className="min-h-11 w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All brands</SelectItem>
                      {brandOptions.map(([slug, name]) => (
                        <SelectItem key={slug} value={slug}>
                          {name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    aria-pressed={onlyOpenPools}
                    onClick={() => applyUpdate({ onlyOpenPools: !onlyOpenPools })}
                    className={`w-full min-h-11 rounded-[var(--r-sm)] px-3 py-2 text-xs font-medium cursor-pointer ${
                      onlyOpenPools
                        ? "bg-[var(--accent)] text-[var(--accent-foreground)]"
                        : "border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)]"
                    }`}
                  >
                    Open Pools Only
                  </button>
                </div>
              </div>
            ) : null}

            <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
              <Button type="button" variant="ghost" onClick={resetAllFilters}>
                Reset all
              </Button>
              <Button type="button" onClick={() => setMobileSheetOpen(false)}>
                Show {filtered.length} cars
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Results Grid or Actionable Empty State */}
      {displayedModels.length === 0 ? (
        <EmptyState
          title="No cars match this combination"
          description="Raise your budget or clear a filter to see more cars."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {higherBudgetSuggestion ? (
                <Button
                  size="sm"
                  onClick={() => applyUpdate({ budgetLakhs: higherBudgetSuggestion.budgetLakhs })}
                >
                  Raise budget to ₹{higherBudgetSuggestion.budgetLakhs}L to see{" "}
                  {higherBudgetSuggestion.matchCount} car
                  {higherBudgetSuggestion.matchCount === 1 ? "" : "s"}
                </Button>
              ) : null}
              {fuels.length > 0 ? (
                <Button size="sm" variant="secondary" onClick={() => applyUpdate({ fuels: [] })}>
                  Clear fuel filter
                </Button>
              ) : null}
              <Button size="sm" variant="secondary" onClick={resetAllFilters}>
                Reset all filters
              </Button>
            </div>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {displayedModels.map((model, index) => {
              const variantsInBudget = model.variants.filter(
                (v) => v.estimatedOnRoadPaise <= budgetMaxPaise
              ).length;
              const isCompared = compareSlugs.includes(model.slug);
              const primaryHref = model.activePool
                ? `/pools/${model.activePool.slug}`
                : `/cars/${model.slug}`;
              const primaryCtaLabel =
                model.statusBadge.kind === "bidding"
                  ? "View pool"
                  : model.statusBadge.kind === "open"
                    ? "Join pool"
                    : "Start a pool";

              return (
                <article
                  key={model.id}
                  className="group flex min-w-0 flex-col overflow-hidden rounded-[var(--r-md)] border border-[var(--border)] bg-[var(--surface)] transition-[border-color,box-shadow] duration-150 hover:border-[var(--border-strong)] hover:shadow-[var(--sh-2)]"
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
                    <span
                      className={`pointer-events-none absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-[var(--r-sm)] border border-[var(--border)] px-2.5 py-1 text-[11px] font-semibold shadow-[var(--sh-1)] tabular-nums ${
                        model.statusBadge.kind === "open"
                          ? "bg-[var(--surface)] text-[var(--accent)]"
                          : model.statusBadge.kind === "bidding"
                            ? "bg-[var(--surface)] text-[var(--warn)]"
                            : "bg-[var(--surface)] text-[var(--muted)]"
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          model.statusBadge.kind === "open"
                            ? "bg-[var(--accent)]"
                            : model.statusBadge.kind === "bidding"
                              ? "bg-[var(--warn)]"
                              : "bg-[var(--muted)]"
                        }`}
                        aria-hidden="true"
                      />
                      {model.statusBadge.label}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-[var(--muted)]">
                      <span className="font-medium">{model.brandName}</span>
                      <span>{model.segment}</span>
                    </div>

                    <h2 className="mt-1.5 text-lg font-semibold text-[var(--text)]">
                      <Link
                        href={`/cars/${model.slug}`}
                        className="transition-colors hover:text-[var(--accent)]"
                      >
                        {model.brandName} {model.name}
                      </Link>
                    </h2>

                    <p className="mt-0.5 text-xs text-[var(--muted)]">
                      {model.fuelSummary} <span aria-hidden="true">·</span> {model.transmissionSummary}
                    </p>

                    <div className="mt-3.5 border-t border-[var(--border)] pt-3 tabular-nums">
                      <div className="flex items-baseline justify-between gap-2">
                        <p
                          className="price text-lg text-[var(--text)]"
                          title={model.exactMinOnRoadTitle}
                        >
                          {model.priceRangeText}
                        </p>
                        <span className="shrink-0 text-xs font-medium text-[var(--accent)]">
                          {variantsInBudget > 0 && variantsInBudget < model.variantCount
                            ? `${variantsInBudget}/${model.variantCount} trims`
                            : `${model.variantCount} trim${model.variantCount === 1 ? "" : "s"}`}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                        {model.exShowroomStartingText}
                      </p>
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-2 border-t border-[var(--border)] pt-3.5">
                      <button
                        type="button"
                        aria-pressed={isCompared}
                        onClick={() => toggleCompare(model.slug, `${model.brandName} ${model.name}`)}
                        className={`inline-flex min-h-11 sm:min-h-10 items-center gap-1.5 rounded-[var(--r-sm)] border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                          isCompared
                            ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--text)] hover:bg-[var(--border)]"
                        }`}
                      >
                        <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isCompared ? "Comparing" : "Compare"}</span>
                      </button>

                      <Link
                        href={primaryHref}
                        className="inline-flex min-h-11 sm:min-h-10 items-center gap-1 rounded-[var(--r-sm)] bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-foreground)] transition-opacity hover:opacity-90"
                      >
                        <span>{primaryCtaLabel}</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {filtered.length > initialLimit ? (
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setExpandedAll((prev) => !prev)}
              >
                {expandedAll ? (
                  <>
                    <span>Show fewer cars</span>
                    <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <span>Show all {filtered.length} cars in this budget</span>
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </Button>
              {compact ? (
                <Button variant="ghost" asChild>
                  <Link href={fullCatalogHref}>
                    <span>Open full catalog filters</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              ) : null}
            </div>
          ) : compact ? (
            <div className="flex justify-center pt-1">
              <Button variant="ghost" asChild>
                <Link href={fullCatalogHref}>
                  <span>Open full catalog filters</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          ) : null}
        </div>
      )}

      {/* Floating Comparison Bar + Modal */}
      {compareModels.length > 0 ? (
        <div
          role="region"
          aria-label="Selected cars for comparison"
          className="fixed bottom-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-[var(--r-md)] border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 shadow-[var(--sh-2)]"
        >
          <span className="text-xs font-medium text-[var(--text)] tabular-nums">
            {compareModels.length}/3 selected to compare
          </span>
          <Button type="button" size="sm" onClick={() => setCompareOpen(true)}>
            <Scale className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Compare now</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setCompareSlugs([])}
          >
            Clear
          </Button>
        </div>
      ) : null}

      <CarCompareDrawer
        models={compareModels}
        cityName={cityName}
        open={compareOpen}
        onOpenChange={setCompareOpen}
        onRemove={(slug) => setCompareSlugs((prev) => prev.filter((s) => s !== slug))}
        onClear={() => {
          setCompareSlugs([]);
          setCompareOpen(false);
        }}
      />
    </div>
  );
}
