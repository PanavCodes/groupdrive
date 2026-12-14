import { formatInrExact, formatInrShort } from "@/lib/money/inr";
import type { CatalogModelView } from "@/lib/queries/catalog";

const BRAND_MONOGRAMS: Record<string, string> = {
  "tata": "TM",
  "maruti-suzuki": "MS",
  "hyundai": "HY",
  "mahindra": "MH",
  "kia": "KA",
  "toyota": "TY",
  "skoda": "SK",
  "honda": "HO",
  "renault": "RN",
  "volkswagen": "VW",
  "nissan": "NS",
  "mg": "MG",
};

export interface ValidatedCarCardViewModel {
  id: string;
  slug: string;
  name: string;
  brandId: string;
  brandName: string;
  brandSlug: string;
  monogram: string;
  segment: string;
  bodyType: string;
  minExShowroomPaise: number;
  maxExShowroomPaise: number;
  minOnRoadPaise: number;
  maxOnRoadPaise: number;
  priceRangeText: string;
  exactMinOnRoadTitle: string;
  exShowroomStartingText: string;
  fuels: string[];
  fuelSummary: string;
  transmissions: string[];
  transmissionSummary: string;
  variantCount: number;
  statusBadge: {
    kind: "open" | "bidding" | "start";
    label: string;
  };
  openPoolCount: number;
  activePool: CatalogModelView["activePool"];
  variants: CatalogModelView["variants"];
}

export function getBrandMonogram(brandSlug: string, brandName: string): string {
  const mapped = BRAND_MONOGRAMS[brandSlug.toLowerCase()];
  if (mapped) return mapped;
  const words = brandName.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0]!.charAt(0)}${words[1]!.charAt(0)}`.toUpperCase();
  }
  return brandName.trim().slice(0, 2).toUpperCase() || "CD";
}

/**
 * Guards against Groupify-style broken cards (Rs 0 prices or 0 variants).
 * Excludes invalid rows with a structured warning instead of rendering corrupted data.
 */
export function toValidatedModelCard(
  model: CatalogModelView,
  cityName: string
): ValidatedCarCardViewModel | null {
  if (!Array.isArray(model.variants) || model.variants.length === 0) {
    console.warn(`[catalog:guard] excluded model=${model.slug}: 0 variants`);
    return null;
  }

  const invalidVariant = model.variants.some(
    (v) =>
      !Number.isSafeInteger(v.exShowroomPaise) ||
      v.exShowroomPaise <= 0 ||
      !Number.isSafeInteger(v.estimatedOnRoadPaise) ||
      v.estimatedOnRoadPaise <= 0
  );
  if (
    invalidVariant ||
    !Number.isSafeInteger(model.minOnRoadPaise) ||
    !Number.isSafeInteger(model.maxOnRoadPaise) ||
    !Number.isSafeInteger(model.minExShowroomPaise) ||
    model.minOnRoadPaise <= 0 ||
    model.maxOnRoadPaise < model.minOnRoadPaise ||
    model.minExShowroomPaise <= 0
  ) {
    console.warn(`[catalog:guard] excluded model=${model.slug}: invalid zero/negative price`);
    return null;
  }

  const fuels = Array.from(new Set(model.variants.map((v) => v.fuel.toUpperCase())));
  const transmissions = Array.from(new Set(model.variants.map((v) => v.transmission)));
  const priceRangeText =
    model.minOnRoadPaise < model.maxOnRoadPaise
      ? `${formatInrShort(model.minOnRoadPaise)} – ${formatInrShort(model.maxOnRoadPaise)}`
      : `From ${formatInrShort(model.minOnRoadPaise)}`;

  let statusBadge: ValidatedCarCardViewModel["statusBadge"] = {
    kind: "start",
    label: "Start a pool",
  };
  if (model.activePool) {
    if (model.activePool.state === "bidding") {
      statusBadge = { kind: "bidding", label: "Bidding live" };
    } else {
      const cohortGoal = Math.max(1, model.activePool.targetSize || model.activePool.minSize);
      statusBadge = {
        kind: "open",
        label: `Open · ${model.activePool.memberCount} of ${cohortGoal} joined`,
      };
    }
  }

  return {
    id: model.id,
    slug: model.slug,
    name: model.name,
    brandId: model.brandId,
    brandName: model.brandName,
    brandSlug: model.brandSlug,
    monogram: getBrandMonogram(model.brandSlug, model.brandName),
    segment: model.segment,
    bodyType: model.bodyType,
    minExShowroomPaise: model.minExShowroomPaise,
    maxExShowroomPaise: model.maxExShowroomPaise,
    minOnRoadPaise: model.minOnRoadPaise,
    maxOnRoadPaise: model.maxOnRoadPaise,
    priceRangeText,
    exactMinOnRoadTitle: `Exact base ${cityName} estimate: ${formatInrExact(model.minOnRoadPaise)}`,
    exShowroomStartingText: `Est. ${cityName} on-road (ex-showroom ${formatInrShort(model.minExShowroomPaise)}+)`,
    fuels,
    fuelSummary: fuels.join(" / "),
    transmissions,
    transmissionSummary: transmissions.join(" · "),
    variantCount: model.variants.length,
    statusBadge,
    openPoolCount: model.openPoolCount,
    activePool: model.activePool,
    variants: model.variants,
  };
}

export function filterValidModelCards(
  models: CatalogModelView[],
  cityName: string
): ValidatedCarCardViewModel[] {
  return models
    .map((m) => toValidatedModelCard(m, cityName))
    .filter((card): card is ValidatedCarCardViewModel => card !== null);
}
