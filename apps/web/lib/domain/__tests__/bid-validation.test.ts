import { describe, expect, it } from "vitest";
import {
  resolveTierDiscount,
  validateBidSubmission,
  type BidSubmissionInput,
} from "../bid-validation";

function validBid(overrides: Partial<BidSubmissionInput> = {}): BidSubmissionInput {
  return {
    deliveryDays: 21,
    validUntil: new Date("2026-12-30T00:00:00Z"),
    noHiddenChargesAttested: true,
    lineItems: [
      { kind: "ex_showroom", label: "Ex-showroom Mumbai", amountPaise: 100_000_000, included: true },
      { kind: "rto", label: "MH Individual RTO", amountPaise: 12_000_000, included: true },
      { kind: "insurance", label: "1+3 Zero-Dep Insurance", amountPaise: 4_200_000, included: true },
      { kind: "tcs", label: "TCS 1%", amountPaise: 1_000_000, included: true },
      { kind: "handling", label: "Handling", amountPaise: 0, included: true },
      { kind: "fastag", label: "FASTag", amountPaise: 60_000, included: true },
      { kind: "accessory", label: "Mudflaps & mats kit", amountPaise: 150_000, included: true },
      { kind: "warranty", label: "Extended warranty", amountPaise: 1_800_000, included: false },
    ],
    tiers: [
      { minBuyers: 5, discountPaise: 2_500_000 },
      { minBuyers: 10, discountPaise: 4_000_000 },
      { minBuyers: 20, discountPaise: 6_000_000 },
    ],
    ...overrides,
  };
}

describe("bid-validation", () => {
  const now = new Date("2026-12-13T10:00:00Z");

  it("accepts a complete valid bid and separates mandatory vs optional totals", () => {
    const result = validateBidSubmission(validBid(), now);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error("Expected valid bid");
    expect(result.data.exShowroomPaise).toBe(100_000_000);
    expect(result.data.grossOnRoadPaise).toBe(117_410_000);
    expect(result.data.freebiesValuePaise).toBe(150_000);
    expect(result.data.optionalAddonsPaise).toBe(1_800_000);
  });

  it("rejects missing no-hidden-charges attestation, invalid deliveryDays, and expired validUntil", () => {
    const res = validateBidSubmission(
      validBid({
        noHiddenChargesAttested: false,
        deliveryDays: 0,
        validUntil: new Date("2026-12-01T00:00:00Z"),
      }),
      now
    );
    expect(res.ok).toBe(false);
    if (res.ok) throw new Error("Expected invalid");
    const fields = res.errors.map((e) => e.field);
    expect(fields).toContain("noHiddenChargesAttested");
    expect(fields).toContain("deliveryDays");
    expect(fields).toContain("validUntil");
  });

  it("rejects deliveryDays above max SLA cap and NaN validUntil", () => {
    const res = validateBidSubmission(
      validBid({
        deliveryDays: 200,
        validUntil: new Date("invalid"),
      }),
      now
    );
    expect(res.ok).toBe(false);
    if (res.ok) throw new Error("Expected invalid");
    expect(res.errors.map((e) => e.field)).toEqual(["deliveryDays", "validUntil"]);
  });

  it("rejects empty line items, missing required breakdown kinds, and invalid amounts", () => {
    const empty = validateBidSubmission(validBid({ lineItems: [] }), now);
    expect(empty.ok).toBe(false);

    const missingKinds = validateBidSubmission(
      validBid({
        lineItems: [
          { kind: "ex_showroom", label: "Ex", amountPaise: 0, included: true },
          { kind: "rto", label: "RTO", amountPaise: -10, included: true },
        ],
      }),
      now
    );
    expect(missingKinds.ok).toBe(false);
    if (missingKinds.ok) throw new Error("Expected invalid");
    const codes = missingKinds.errors.map((e) => e.code);
    expect(codes).toContain("INVALID_EX_SHOWROOM");
    expect(codes).toContain("NEGATIVE_LINE_ITEM");
    expect(codes).toContain("MISSING_LINE_ITEM_KIND");

    const badHandling = validateBidSubmission(
      validBid({
        lineItems: [
          { kind: "ex_showroom", label: "Ex", amountPaise: 100_000_000, included: true },
          { kind: "rto", label: "RTO", amountPaise: 10_000_000, included: true },
          { kind: "insurance", label: "Ins", amountPaise: 3_000_000, included: true },
          { kind: "tcs", label: "TCS", amountPaise: 1_000_000, included: true },
          { kind: "handling", label: "Handling", amountPaise: 2_500_000, included: true },
          { kind: "fastag", label: "FASTag", amountPaise: 60_000, included: true },
        ],
      }),
      now
    );
    expect(badHandling.ok).toBe(false);
    if (badHandling.ok) throw new Error("Expected invalid");
    expect(badHandling.errors.map((e) => e.code)).toContain("HANDLING_CAP_EXCEEDED");
  });

  it("enforces monotonic tier buyer counts and discounts within caps (FR-032 acceptance)", () => {
    const nonMonotonic = validateBidSubmission(
      validBid({
        tiers: [
          { minBuyers: 5, discountPaise: 4_000_000 },
          { minBuyers: 10, discountPaise: 3_000_000 },
        ],
      }),
      now
    );
    expect(nonMonotonic.ok).toBe(false);
    if (nonMonotonic.ok) throw new Error("Expected invalid");
    expect(nonMonotonic.errors[0]?.code).toBe("NON_MONOTONIC_TIERS");

    const duplicateCounts = validateBidSubmission(
      validBid({
        tiers: [
          { minBuyers: 5, discountPaise: 2_000_000 },
          { minBuyers: 5, discountPaise: 3_000_000 },
        ],
      }),
      now
    );
    expect(duplicateCounts.ok).toBe(false);

    const excessiveDiscount = validateBidSubmission(
      validBid({
        tiers: [{ minBuyers: 5, discountPaise: 40_000_000 }],
      }),
      now
    );
    expect(excessiveDiscount.ok).toBe(false);
    if (excessiveDiscount.ok) throw new Error("Expected invalid");
    expect(excessiveDiscount.errors.map((e) => e.code)).toContain("DISCOUNT_EXCEEDS_CAP");

    const emptyTiers = validateBidSubmission(validBid({ tiers: [] }), now);
    expect(emptyTiers.ok).toBe(false);

    const invalidFirstTier = validateBidSubmission(
      validBid({ tiers: [{ minBuyers: 0, discountPaise: -100 }] }),
      now
    );
    expect(invalidFirstTier.ok).toBe(false);
  });

  it("resolves tier discount deterministically for any pool size", () => {
    const tiers = [
      { minBuyers: 5, discountPaise: 2_500_000 },
      { minBuyers: 10, discountPaise: 4_000_000 },
      { minBuyers: 20, discountPaise: 6_000_000 },
    ];
    expect(resolveTierDiscount(tiers, 3)).toBe(0);
    expect(resolveTierDiscount(tiers, 5)).toBe(2_500_000);
    expect(resolveTierDiscount(tiers, 14)).toBe(4_000_000);
    expect(resolveTierDiscount(tiers, 25)).toBe(6_000_000);
    expect(resolveTierDiscount([], 10)).toBe(0);
  });
});
