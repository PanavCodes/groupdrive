import { describe, expect, it } from "vitest";
import type { ValidatedCarCardViewModel } from "../card-view-model";
import {
  computeFuelCounts,
  filterAndSortCards,
  lakhsToSliderPos,
  parseFuelParam,
  serializeExplorerQuery,
  sliderPosToLakhs,
  suggestHigherBudget,
} from "../explorer-logic";

function mockCard(partial: Partial<ValidatedCarCardViewModel>): ValidatedCarCardViewModel {
  return {
    id: partial.id ?? "id",
    slug: partial.slug ?? "car",
    name: partial.name ?? "Car",
    brandId: "b",
    brandName: partial.brandName ?? "Brand",
    brandSlug: partial.brandSlug ?? "brand",
    monogram: "CD",
    segment: "SUV",
    bodyType: partial.bodyType ?? "SUV",
    minExShowroomPaise: 80_000_000,
    maxExShowroomPaise: 120_000_000,
    minOnRoadPaise: partial.minOnRoadPaise ?? 100_000_000,
    maxOnRoadPaise: partial.maxOnRoadPaise ?? 150_000_000,
    priceRangeText: "₹10.0 lakh – ₹15.0 lakh",
    exactMinOnRoadTitle: "₹10,00,000",
    exShowroomStartingText: "Ex-showroom ₹8.0 lakh+",
    fuels: ["PETROL"],
    fuelSummary: "PETROL",
    transmissions: ["MT"],
    transmissionSummary: "MT",
    variantCount: partial.variantCount ?? 2,
    statusBadge: { kind: "start", label: "Start a pool" },
    openPoolCount: partial.openPoolCount ?? 0,
    activePool: partial.activePool ?? null,
    variants: partial.variants ?? [
      {
        id: "v",
        name: "Base",
        fuel: "petrol",
        transmission: "MT",
        seating: 5,
        exShowroomPaise: 80_000_000,
        estimatedOnRoadPaise: partial.minOnRoadPaise ?? 100_000_000,
        rtoPaise: 10_000_000,
        insurancePaise: 5_000_000,
        tcsPaise: 0,
        fastagPaise: 50_000,
        isReferenceSeed: true,
      },
    ],
  };
}

describe("Budget Explorer Non-Linear Slider, Multi-Select Fuels, Sorting & URL Sync", () => {
  it("maps slider positions monotonically between Rs 6L and Rs 65L+", () => {
    expect(sliderPosToLakhs(0)).toBe(6);
    expect(sliderPosToLakhs(20)).toBe(10);
    expect(sliderPosToLakhs(45)).toBe(15);
    expect(sliderPosToLakhs(100)).toBe(65);
    expect(lakhsToSliderPos(15)).toBe(45);
    expect(lakhsToSliderPos(65)).toBe(100);
  });

  it("supports multi-select fuels, counts, real sorting including 'buyers', and empty-state recovery", () => {
    const punch = mockCard({
      slug: "tata-punch",
      name: "Punch",
      minOnRoadPaise: 70_000_000,
      variantCount: 2,
      openPoolCount: 1,
      activePool: { id: "p1", slug: "p1", state: "open", memberCount: 4, minSize: 8, targetSize: 12 },
      variants: [
        {
          id: "vp1",
          name: "Pure CNG",
          fuel: "cng",
          transmission: "MT",
          seating: 5,
          exShowroomPaise: 60_000_000,
          estimatedOnRoadPaise: 70_000_000,
          rtoPaise: 0,
          insurancePaise: 0,
          tcsPaise: 0,
          fastagPaise: 0,
          isReferenceSeed: true,
        },
      ],
    });
    const creta = mockCard({
      slug: "hyundai-creta",
      name: "Creta",
      minOnRoadPaise: 130_000_000,
      variantCount: 5,
      openPoolCount: 1,
      activePool: { id: "p2", slug: "p2", state: "open", memberCount: 9, minSize: 8, targetSize: 12 },
      variants: [
        {
          id: "vc1",
          name: "SX Diesel",
          fuel: "diesel",
          transmission: "AT",
          seating: 5,
          exShowroomPaise: 110_000_000,
          estimatedOnRoadPaise: 130_000_000,
          rtoPaise: 0,
          insurancePaise: 0,
          tcsPaise: 0,
          fastagPaise: 0,
          isReferenceSeed: true,
        },
      ],
    });

    const multiFuel = filterAndSortCards([punch, creta], {
      budgetLakhs: 65,
      searchQuery: "",
      brandSlug: "all",
      bodyType: "all",
      fuels: ["cng", "diesel"],
      sortBy: "buyers",
      onlyOpenPools: false,
    });
    expect(multiFuel.map((c) => c.slug)).toEqual(["hyundai-creta", "tata-punch"]);

    const counts = computeFuelCounts([punch, creta], {
      budgetLakhs: 65,
      searchQuery: "",
      brandSlug: "all",
      bodyType: "all",
      onlyOpenPools: false,
    });
    expect(counts.all).toBe(2);
    expect(counts.cng).toBe(1);
    expect(counts.diesel).toBe(1);

    const suggestion = suggestHigherBudget([punch, creta], {
      budgetLakhs: 10,
      searchQuery: "",
      brandSlug: "all",
      bodyType: "all",
      fuels: ["diesel"],
      sortBy: "pools",
      onlyOpenPools: false,
    });
    expect(suggestion).toEqual({ budgetLakhs: 15, matchCount: 1 });
  });

  it("parses and serializes URL filter parameters cleanly", () => {
    expect(parseFuelParam("petrol,ev,unknown,petrol")).toEqual(["petrol", "ev"]);
    const qs = serializeExplorerQuery(
      {
        budgetLakhs: 15,
        searchQuery: "nexon",
        brandSlug: "tata",
        bodyType: "suv",
        fuels: ["petrol", "cng"],
        sortBy: "buyers",
        onlyOpenPools: true,
      },
      65
    );
    expect(qs).toBe("?budget=15&brand=tata&body=suv&fuel=petrol%2Ccng&sort=buyers&pools=1&q=nexon");
  });
});
