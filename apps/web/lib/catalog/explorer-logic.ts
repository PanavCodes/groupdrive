import type { ValidatedCarCardViewModel } from "./card-view-model";

export const ONE_LAKH_PAISE = 10_000_000;
export const MIN_BUDGET_LAKHS = 6;
export const MAX_BUDGET_LAKHS = 65;

export const BUDGET_BRACKETS = [
  { label: "Under ₹8L", value: 8 },
  { label: "Under ₹10L", value: 10 },
  { label: "Under ₹12L", value: 12 },
  { label: "Under ₹15L", value: 15 },
  { label: "Under ₹20L", value: 20 },
  { label: "Under ₹25L", value: 25 },
  { label: "Under ₹40L", value: 40 },
  { label: "All (₹65L+)", value: 65 },
] as const;

export const FUEL_FILTERS = ["petrol", "diesel", "cng", "hybrid", "ev"] as const;
export const BODY_FILTERS = ["all", "suv", "sedan", "hatchback", "mpv"] as const;

export type SortOption = "pools" | "buyers" | "price-asc" | "price-desc" | "trims";

/**
 * Piecewise-linear anchors mapping slider position [0..100] <-> budget in lakhs [6..65]
 * so budget sensitivity is higher in the Rs 6L-22L core Indian buyer segment.
 */
const SLIDER_ANCHORS: ReadonlyArray<{ pos: number; lakhs: number }> = [
  { pos: 0, lakhs: 6 },
  { pos: 20, lakhs: 10 },
  { pos: 45, lakhs: 15 },
  { pos: 65, lakhs: 22 },
  { pos: 82, lakhs: 35 },
  { pos: 92, lakhs: 50 },
  { pos: 100, lakhs: 65 },
];

export const SLIDER_TICK_LABELS = [
  { pos: 0, label: "₹6L" },
  { pos: 20, label: "₹10L" },
  { pos: 45, label: "₹15L" },
  { pos: 65, label: "₹22L" },
  { pos: 82, label: "₹35L" },
  { pos: 100, label: "₹65L+" },
] as const;

export function clampBudgetLakhs(value: number | undefined, fallback: number): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(MAX_BUDGET_LAKHS, Math.max(MIN_BUDGET_LAKHS, Math.round(value)));
}

export function sliderPosToLakhs(pos: number): number {
  const clamped = Math.min(100, Math.max(0, pos));
  for (let i = 0; i < SLIDER_ANCHORS.length - 1; i += 1) {
    const a = SLIDER_ANCHORS[i]!;
    const b = SLIDER_ANCHORS[i + 1]!;
    if (clamped >= a.pos && clamped <= b.pos) {
      const ratio = (clamped - a.pos) / (b.pos - a.pos);
      return Math.round(a.lakhs + ratio * (b.lakhs - a.lakhs));
    }
  }
  return MAX_BUDGET_LAKHS;
}

export function lakhsToSliderPos(lakhs: number): number {
  const clamped = clampBudgetLakhs(lakhs, MAX_BUDGET_LAKHS);
  for (let i = 0; i < SLIDER_ANCHORS.length - 1; i += 1) {
    const a = SLIDER_ANCHORS[i]!;
    const b = SLIDER_ANCHORS[i + 1]!;
    if (clamped >= a.lakhs && clamped <= b.lakhs) {
      const ratio = (clamped - a.lakhs) / (b.lakhs - a.lakhs);
      return Math.round(a.pos + ratio * (b.pos - a.pos));
    }
  }
  return 100;
}

export interface ExplorerFilterState {
  budgetLakhs: number;
  searchQuery: string;
  brandSlug: string;
  bodyType: string;
  fuels: string[];
  sortBy: SortOption;
  onlyOpenPools: boolean;
}

export function filterAndSortCards(
  cards: ValidatedCarCardViewModel[],
  state: ExplorerFilterState
): ValidatedCarCardViewModel[] {
  const budgetMaxPaise = state.budgetLakhs * ONE_LAKH_PAISE;
  const queryLower = state.searchQuery.trim().toLowerCase();
  const activeFuels = state.fuels.map((f) => f.toLowerCase()).filter((f) => f !== "all");

  const matches = cards.filter((m) => {
    if (m.minOnRoadPaise > budgetMaxPaise) return false;
    if (state.brandSlug !== "all" && m.brandSlug !== state.brandSlug) return false;
    if (state.bodyType !== "all" && m.bodyType.toLowerCase() !== state.bodyType) return false;
    if (state.onlyOpenPools && m.openPoolCount === 0) return false;
    if (
      queryLower &&
      !`${m.brandName} ${m.name} ${m.segment}`.toLowerCase().includes(queryLower)
    ) {
      return false;
    }
    if (
      activeFuels.length > 0 &&
      !m.variants.some(
        (v) => activeFuels.includes(v.fuel.toLowerCase()) && v.estimatedOnRoadPaise <= budgetMaxPaise
      )
    ) {
      return false;
    }
    return true;
  });

  return [...matches].sort((a, b) => {
    if (state.sortBy === "price-asc") {
      return a.minOnRoadPaise - b.minOnRoadPaise;
    }
    if (state.sortBy === "price-desc") {
      return b.minOnRoadPaise - a.minOnRoadPaise;
    }
    if (state.sortBy === "trims") {
      if (b.variantCount !== a.variantCount) return b.variantCount - a.variantCount;
      return a.minOnRoadPaise - b.minOnRoadPaise;
    }
    if (state.sortBy === "buyers") {
      const buyerDiff = (b.activePool?.memberCount ?? 0) - (a.activePool?.memberCount ?? 0);
      if (buyerDiff !== 0) return buyerDiff;
      if (b.openPoolCount !== a.openPoolCount) return b.openPoolCount - a.openPoolCount;
      return a.minOnRoadPaise - b.minOnRoadPaise;
    }
    // Default ("pools"): prioritize active pools first, then most joined, then lower price.
    const aActive = a.activePool ? 1 : 0;
    const bActive = b.activePool ? 1 : 0;
    if (aActive !== bActive) return bActive - aActive;
    const memberDiff = (b.activePool?.memberCount ?? 0) - (a.activePool?.memberCount ?? 0);
    if (memberDiff !== 0) return memberDiff;
    return a.minOnRoadPaise - b.minOnRoadPaise;
  });
}

export function computeFuelCounts(
  cards: ValidatedCarCardViewModel[],
  state: Omit<ExplorerFilterState, "fuels" | "sortBy">
): Record<string, number> {
  const budgetMaxPaise = state.budgetLakhs * ONE_LAKH_PAISE;
  const queryLower = state.searchQuery.trim().toLowerCase();
  const base = cards.filter((m) => {
    if (m.minOnRoadPaise > budgetMaxPaise) return false;
    if (state.brandSlug !== "all" && m.brandSlug !== state.brandSlug) return false;
    if (state.bodyType !== "all" && m.bodyType.toLowerCase() !== state.bodyType) return false;
    if (state.onlyOpenPools && m.openPoolCount === 0) return false;
    if (
      queryLower &&
      !`${m.brandName} ${m.name} ${m.segment}`.toLowerCase().includes(queryLower)
    ) {
      return false;
    }
    return true;
  });

  const counts: Record<string, number> = { all: base.length };
  for (const fuel of FUEL_FILTERS) {
    counts[fuel] = base.filter((m) =>
      m.variants.some(
        (v) => v.fuel.toLowerCase() === fuel && v.estimatedOnRoadPaise <= budgetMaxPaise
      )
    ).length;
  }
  return counts;
}

export function suggestHigherBudget(
  cards: ValidatedCarCardViewModel[],
  state: ExplorerFilterState
): { budgetLakhs: number; matchCount: number } | null {
  for (const b of BUDGET_BRACKETS) {
    if (b.value <= state.budgetLakhs) continue;
    const raised = filterAndSortCards(cards, { ...state, budgetLakhs: b.value });
    if (raised.length > 0) {
      return { budgetLakhs: b.value, matchCount: raised.length };
    }
  }
  return null;
}

export function parseFuelParam(raw?: string | null): string[] {
  if (!raw || raw.toLowerCase() === "all") return [];
  const allowed = new Set<string>(FUEL_FILTERS);
  return Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter((s) => allowed.has(s))
    )
  );
}

export function serializeExplorerQuery(state: ExplorerFilterState, defaultBudget: number): string {
  const params = new URLSearchParams();
  if (state.budgetLakhs !== defaultBudget) params.set("budget", String(state.budgetLakhs));
  if (state.brandSlug !== "all") params.set("brand", state.brandSlug);
  if (state.bodyType !== "all") params.set("body", state.bodyType);
  if (state.fuels.length > 0) params.set("fuel", state.fuels.join(","));
  if (state.sortBy !== "pools") params.set("sort", state.sortBy);
  if (state.onlyOpenPools) params.set("pools", "1");
  if (state.searchQuery.trim()) params.set("q", state.searchQuery.trim());
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}
