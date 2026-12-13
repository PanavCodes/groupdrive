export type FuelType = "petrol" | "diesel" | "cng" | "hybrid" | "ev";
export type SupportedStateCode = "MH";

export interface OnRoadEstimateInput {
  stateCode: SupportedStateCode;
  exShowroomPaise: number;
  fuel: FuelType;
}

export interface OnRoadEstimateBreakdown {
  stateCode: SupportedStateCode;
  ruleVersion: string;
  exShowroomPaise: number;
  rtoPaise: number;
  rtoRatePercent: number;
  insurancePaise: number;
  tcsPaise: number;
  fastagPaise: number;
  handlingPaise: number;
  totalOnRoadPaise: number;
}

export interface FairPriceComparison {
  savingsPaise: number;
  savingsBps: number;
  verdict: "below_estimate" | "near_estimate" | "above_estimate";
}

export class UnsupportedStatePricingError extends Error {
  constructor(stateCode: string) {
    super(`Unsupported state tax rule table: ${stateCode}`);
    this.name = "UnsupportedStatePricingError";
  }
}

const TEN_LAKH_PAISE = 100_000_000;
const TWENTY_LAKH_PAISE = 200_000_000;
const STANDARD_FASTAG_PAISE = 60_000; // ₹600
const INSURANCE_RATE = 0.036; // VERIFY: 1+3 comprehensive zero-dep benchmark ~3.6% of ex-showroom
const TCS_RATE = 0.01; // Section 206C(1F) 1% on cars exceeding ₹10,00,000 ex-showroom

// Verified Maharashtra Individual (Non-Transport) Motor Vehicle Tax brackets:
// - EV: 0% (100% MH EV policy exemption)
// - CNG/LPG: 8% (<= ₹10L), 9% (₹10L–₹20L), 10% (> ₹20L) per MH Budget 2025-26 +1% hike effective July 1, 2025
// - Petrol / Hybrid: 11% (<= ₹10L), 12% (₹10L–₹20L), 13% (> ₹20L)
// - Diesel: 13% (<= ₹10L), 14% (₹10L–₹20L), 15% (> ₹20L)
function computeMaharashtraRtoRatePercent(exShowroomPaise: number, fuel: FuelType): number {
  if (fuel === "ev") return 0;
  if (fuel === "cng") {
    if (exShowroomPaise <= TEN_LAKH_PAISE) return 8;
    if (exShowroomPaise <= TWENTY_LAKH_PAISE) return 9;
    return 10;
  }
  if (fuel === "diesel") {
    if (exShowroomPaise <= TEN_LAKH_PAISE) return 13;
    if (exShowroomPaise <= TWENTY_LAKH_PAISE) return 14;
    return 15;
  }
  if (exShowroomPaise <= TEN_LAKH_PAISE) return 11;
  if (exShowroomPaise <= TWENTY_LAKH_PAISE) return 12;
  return 13;
}

/**
 * Computes an itemised illustrative on-road price estimate from state tax rules.
 */
export function estimateOnRoadPrice(input: OnRoadEstimateInput): OnRoadEstimateBreakdown {
  if (input.stateCode !== "MH") {
    throw new UnsupportedStatePricingError(input.stateCode);
  }
  if (!Number.isSafeInteger(input.exShowroomPaise) || input.exShowroomPaise <= 0) {
    throw new Error("exShowroomPaise must be a positive integer");
  }

  const rtoRatePercent = computeMaharashtraRtoRatePercent(input.exShowroomPaise, input.fuel);
  const rtoPaise = Math.round((input.exShowroomPaise * rtoRatePercent) / 100);
  const insurancePaise = Math.round(input.exShowroomPaise * INSURANCE_RATE);
  const tcsPaise =
    input.exShowroomPaise > TEN_LAKH_PAISE ? Math.round(input.exShowroomPaise * TCS_RATE) : 0;
  const fastagPaise = STANDARD_FASTAG_PAISE;
  const handlingPaise = 0;

  return {
    stateCode: input.stateCode,
    ruleVersion: "2026.12-MH-RTO",
    exShowroomPaise: input.exShowroomPaise,
    rtoPaise,
    rtoRatePercent,
    insurancePaise,
    tcsPaise,
    fastagPaise,
    handlingPaise,
    totalOnRoadPaise:
      input.exShowroomPaise + rtoPaise + insurancePaise + tcsPaise + fastagPaise + handlingPaise,
  };
}

/**
 * Computes Fair Price Meter delta between a dealer bid and Convoy's benchmark estimate.
 */
export function compareBidToFairEstimate(
  bidNetOnRoadPaise: number,
  fairEstimateTotalPaise: number
): FairPriceComparison {
  if (fairEstimateTotalPaise <= 0) {
    throw new Error("fairEstimateTotalPaise must be positive");
  }
  const savingsPaise = fairEstimateTotalPaise - bidNetOnRoadPaise;
  const savingsBps = Math.round((savingsPaise / fairEstimateTotalPaise) * 10_000);

  let verdict: FairPriceComparison["verdict"] = "near_estimate";
  if (savingsBps >= 100) {
    verdict = "below_estimate";
  } else if (savingsBps <= -100) {
    verdict = "above_estimate";
  }

  return { savingsPaise, savingsBps, verdict };
}
