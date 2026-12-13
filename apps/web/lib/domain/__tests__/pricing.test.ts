import { describe, expect, it } from "vitest";
import {
  compareBidToFairEstimate,
  estimateOnRoadPrice,
  UnsupportedStatePricingError,
} from "../pricing";

describe("pricing domain engine", () => {
  it("computes MH Maharashtra petrol on-road slabs + 1% TCS over 10 lakh accurately", () => {
    const estimate = estimateOnRoadPrice({
      stateCode: "MH",
      exShowroomPaise: 120_000_000,
      fuel: "petrol",
    });

    expect(estimate.exShowroomPaise).toBe(120_000_000);
    expect(estimate.rtoPaise).toBe(14_400_000); // 12% MH bracket for Rs 10L–20L petrol
    expect(estimate.tcsPaise).toBe(1_200_000); // 1% TCS above Rs 10L
    expect(estimate.fastagPaise).toBe(60_000);
    expect(estimate.handlingPaise).toBe(0);
    expect(estimate.totalOnRoadPaise).toBeGreaterThan(estimate.exShowroomPaise);
    expect(estimate.ruleVersion).toContain("MH");
  });

  it("computes lower MH bracket (< 10L), CNG slabs (8/9/10%), diesel surcharge, high bracket (> 20L), and EV exemption", () => {
    const sub10LCng = estimateOnRoadPrice({
      stateCode: "MH",
      exShowroomPaise: 80_000_000,
      fuel: "cng",
    });
    expect(sub10LCng.rtoPaise).toBe(6_400_000); // 8% under 10L CNG (post July 2025 +1% MH revision)
    expect(sub10LCng.tcsPaise).toBe(0); // <= 10L => zero TCS

    const midCng = estimateOnRoadPrice({
      stateCode: "MH",
      exShowroomPaise: 150_000_000,
      fuel: "cng",
    });
    expect(midCng.rtoPaise).toBe(13_500_000); // 9% for 10L–20L CNG

    const highCng = estimateOnRoadPrice({
      stateCode: "MH",
      exShowroomPaise: 220_000_000,
      fuel: "cng",
    });
    expect(highCng.rtoPaise).toBe(22_000_000); // 10% above 20L CNG

    const sub10LPetrol = estimateOnRoadPrice({
      stateCode: "MH",
      exShowroomPaise: 80_000_000,
      fuel: "petrol",
    });
    expect(sub10LPetrol.rtoPaise).toBe(8_800_000); // 11% under 10L petrol

    const highDiesel = estimateOnRoadPrice({
      stateCode: "MH",
      exShowroomPaise: 220_000_000,
      fuel: "diesel",
    });
    expect(highDiesel.rtoPaise).toBe(33_000_000); // 15% over 20L diesel
    expect(highDiesel.tcsPaise).toBe(2_200_000);

    const ev = estimateOnRoadPrice({
      stateCode: "MH",
      exShowroomPaise: 180_000_000,
      fuel: "ev",
    });
    expect(ev.rtoPaise).toBe(0); // EV road-tax exemption reference
    expect(ev.tcsPaise).toBe(1_800_000);

    const midDiesel = estimateOnRoadPrice({
      stateCode: "MH",
      exShowroomPaise: 150_000_000,
      fuel: "diesel",
    });
    expect(midDiesel.rtoPaise).toBe(21_000_000); // 14% 10-20L diesel

    const lowDiesel = estimateOnRoadPrice({
      stateCode: "MH",
      exShowroomPaise: 90_000_000,
      fuel: "diesel",
    });
    expect(lowDiesel.rtoPaise).toBe(11_700_000); // 13% <=10L diesel

    const highPetrol = estimateOnRoadPrice({
      stateCode: "MH",
      exShowroomPaise: 210_000_000,
      fuel: "hybrid",
    });
    expect(highPetrol.rtoPaise).toBe(27_300_000); // 13% >20L petrol/hybrid
  });

  it("throws typed error for unsupported state or invalid exShowroomPaise", () => {
    expect(() =>
      estimateOnRoadPrice({ stateCode: "ZZ" as "MH", exShowroomPaise: 100_000_000, fuel: "petrol" })
    ).toThrow(UnsupportedStatePricingError);

    expect(() =>
      estimateOnRoadPrice({ stateCode: "MH", exShowroomPaise: 0, fuel: "petrol" })
    ).toThrow();
  });

  it("evaluates Fair Price Meter verdict vs GroupDrive estimated on-road price", () => {
    const below = compareBidToFairEstimate(135_000_000, 140_000_000);
    expect(below.verdict).toBe("below_estimate");
    expect(below.savingsPaise).toBe(5_000_000);

    const near = compareBidToFairEstimate(139_500_000, 140_000_000);
    expect(near.verdict).toBe("near_estimate");

    const above = compareBidToFairEstimate(143_000_000, 140_000_000);
    expect(above.verdict).toBe("above_estimate");
    expect(above.savingsPaise).toBe(-3_000_000);

    expect(() => compareBidToFairEstimate(100, 0)).toThrow();
  });
});
