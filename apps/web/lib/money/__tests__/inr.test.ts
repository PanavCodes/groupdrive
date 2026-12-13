import { describe, expect, it } from "vitest";
import { formatInrExact, formatInrShort, paiseToRupees, rupeesToPaise } from "../inr";

describe("INR money formatting", () => {
  it("formats exact Indian rupees with lakh separators", () => {
    expect(formatInrExact(124_500_000)).toBe("₹12,45,000");
    expect(formatInrExact(350_000)).toBe("₹3,500");
    expect(formatInrExact(0)).toBe("₹0");
  });

  it("formats lakh and crore shorthand accurately", () => {
    expect(formatInrShort(124_000_000)).toBe("₹12.4 lakh");
    expect(formatInrShort(124_500_000)).toBe("₹12.45 lakh");
    expect(formatInrShort(100_000_000)).toBe("₹10.0 lakh");
    expect(formatInrShort(1_250_000_000)).toBe("₹1.25 crore");
    expect(formatInrShort(-50_000_000)).toBe("-₹5.0 lakh");
    expect(formatInrShort(95_000_00)).toBe("₹95,000");
  });

  it("converts between rupees and integer paise", () => {
    expect(rupeesToPaise(1245000)).toBe(124_500_000);
    expect(paiseToRupees(124_500_000)).toBe(1_245_000);
  });

  it("rejects non-integer paise or non-finite rupees", () => {
    expect(() => formatInrExact(100.5)).toThrow();
    expect(() => formatInrShort(Number.NaN)).toThrow();
    expect(() => rupeesToPaise(Number.POSITIVE_INFINITY)).toThrow();
    expect(() => paiseToRupees(12.34)).toThrow();
  });
});
