export type BidLineItemKind =
  | "ex_showroom"
  | "rto"
  | "insurance"
  | "tcs"
  | "handling"
  | "fastag"
  | "accessory"
  | "warranty"
  | "other";

export interface BidLineItemInput {
  kind: BidLineItemKind;
  label: string;
  amountPaise: number;
  included: boolean;
}

export interface BidTierInput {
  minBuyers: number;
  discountPaise: number;
}

export interface BidSubmissionInput {
  deliveryDays: number;
  validUntil: Date;
  noHiddenChargesAttested: boolean;
  lineItems: BidLineItemInput[];
  tiers: BidTierInput[];
}

export interface BidValidationError {
  code: string;
  field: string;
  message: string;
}

export interface ValidatedBidSummary {
  exShowroomPaise: number;
  grossOnRoadPaise: number;
  freebiesValuePaise: number;
  optionalAddonsPaise: number;
  sortedTiers: BidTierInput[];
}

export type BidValidationResult =
  | { ok: true; data: ValidatedBidSummary }
  | { ok: false; errors: BidValidationError[] };

const REQUIRED_KINDS: BidLineItemKind[] = [
  "ex_showroom",
  "rto",
  "insurance",
  "tcs",
  "handling",
  "fastag",
];

const MAX_DELIVERY_DAYS = 180;
const MAX_HANDLING_FEE_PAISE = 500_000; // ₹5,000 strict cap against junk fees
const MAX_DISCOUNT_RATIO = 0.3; // sanity cap: max 30% of ex-showroom

/**
 * Validates sealed bid structure, required itemised breakdown, no-hidden-charges attestation,
 * fee caps, and strictly monotonic increasing volume discounts.
 */
export function validateBidSubmission(input: BidSubmissionInput, now: Date): BidValidationResult {
  const errors: BidValidationError[] = [];

  if (!input.noHiddenChargesAttested) {
    errors.push({
      code: "MISSING_ATTESTATION",
      field: "noHiddenChargesAttested",
      message: "Dealer must attest that no undisclosed mandatory charges apply",
    });
  }

  if (!Number.isInteger(input.deliveryDays) || input.deliveryDays < 1 || input.deliveryDays > MAX_DELIVERY_DAYS) {
    errors.push({
      code: "INVALID_DELIVERY_DAYS",
      field: "deliveryDays",
      message: `Delivery SLA must be an integer between 1 and ${MAX_DELIVERY_DAYS} days`,
    });
  }

  if (Number.isNaN(input.validUntil.getTime()) || input.validUntil.getTime() < now.getTime()) {
    errors.push({
      code: "EXPIRED_VALIDITY",
      field: "validUntil",
      message: "Bid validity date must be on or after today",
    });
  }

  let exShowroomPaise = 0;
  let grossOnRoadPaise = 0;
  let freebiesValuePaise = 0;
  let optionalAddonsPaise = 0;

  if (input.lineItems.length === 0) {
    errors.push({
      code: "EMPTY_LINE_ITEMS",
      field: "lineItems",
      message: "At least one itemised price line item is required",
    });
  } else {
    const presentKinds = new Set<BidLineItemKind>();
    for (let i = 0; i < input.lineItems.length; i += 1) {
      const item = input.lineItems[i]!;
      presentKinds.add(item.kind);

      if (!Number.isSafeInteger(item.amountPaise) || item.amountPaise < 0) {
        errors.push({
          code: "NEGATIVE_LINE_ITEM",
          field: `lineItems.${i}.amountPaise`,
          message: "Line item amount must be a non-negative integer in paise",
        });
        continue;
      }

      if (item.kind === "ex_showroom") {
        if (item.amountPaise <= 0) {
          errors.push({
            code: "INVALID_EX_SHOWROOM",
            field: `lineItems.${i}.amountPaise`,
            message: "Ex-showroom price must be greater than ₹0",
          });
        } else {
          exShowroomPaise += item.amountPaise;
        }
      }

      if (item.kind === "handling" && item.amountPaise > MAX_HANDLING_FEE_PAISE) {
        errors.push({
          code: "HANDLING_CAP_EXCEEDED",
          field: `lineItems.${i}.amountPaise`,
          message: "Handling fee exceeds the GroupDrive ₹5,000 policy cap",
        });
      }

      if (item.included) {
        grossOnRoadPaise += item.amountPaise;
        if (item.kind === "accessory" || item.kind === "warranty" || item.kind === "other") {
          freebiesValuePaise += item.amountPaise;
        }
      } else {
        optionalAddonsPaise += item.amountPaise;
      }
    }

    for (const reqKind of REQUIRED_KINDS) {
      if (!presentKinds.has(reqKind)) {
        errors.push({
          code: "MISSING_LINE_ITEM_KIND",
          field: "lineItems",
          message: `Missing mandatory breakdown item: ${reqKind}`,
        });
      }
    }
  }

  const maxAllowedDiscount = Math.round(exShowroomPaise * MAX_DISCOUNT_RATIO);
  if (input.tiers.length === 0) {
    errors.push({
      code: "EMPTY_TIERS",
      field: "tiers",
      message: "At least one buyer-volume discount tier is required",
    });
  } else {
    for (let i = 0; i < input.tiers.length; i += 1) {
      const tier = input.tiers[i]!;
      if (!Number.isInteger(tier.minBuyers) || tier.minBuyers < 1 || !Number.isSafeInteger(tier.discountPaise) || tier.discountPaise < 0) {
        errors.push({
          code: "INVALID_TIER_VALUE",
          field: `tiers.${i}`,
          message: "Tier buyer count must be >= 1 and discount >= 0 paise",
        });
        continue;
      }

      if (exShowroomPaise > 0 && tier.discountPaise > maxAllowedDiscount) {
        errors.push({
          code: "DISCOUNT_EXCEEDS_CAP",
          field: `tiers.${i}.discountPaise`,
          message: "Tier discount exceeds maximum 30% ex-showroom guardrail",
        });
      }

      if (i > 0) {
        const prev = input.tiers[i - 1]!;
        if (tier.minBuyers <= prev.minBuyers || tier.discountPaise <= prev.discountPaise) {
          errors.push({
            code: "NON_MONOTONIC_TIERS",
            field: `tiers.${i}`,
            message: "Each higher buyer tier must strictly increase both minBuyers and discount",
          });
        }
      }
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      exShowroomPaise,
      grossOnRoadPaise,
      freebiesValuePaise,
      optionalAddonsPaise,
      sortedTiers: [...input.tiers].sort((a, b) => a.minBuyers - b.minBuyers),
    },
  };
}

/**
 * Resolves the highest unlocked discount tier for a given active pool size.
 */
export function resolveTierDiscount(tiers: readonly BidTierInput[], poolSize: number): number {
  const ordered = [...tiers].sort((a, b) => a.minBuyers - b.minBuyers);
  let matched = 0;
  for (const tier of ordered) {
    if (poolSize >= tier.minBuyers) {
      matched = tier.discountPaise;
    }
  }
  return matched;
}
