import { describe, expect, it, vi } from "vitest";
import type { CatalogModelView } from "@/lib/queries/catalog";
import { filterValidModelCards, toValidatedModelCard } from "../card-view-model";

function makeBaseModel(overrides: Partial<CatalogModelView> = {}): CatalogModelView {
  return {
    id: "m1",
    slug: "maruti-swift",
    name: "Swift",
    brandId: "b1",
    brandName: "Maruti Suzuki",
    brandSlug: "maruti-suzuki",
    segment: "Hatchback",
    bodyType: "Hatchback",
    summary: "Popular city hatchback",
    minExShowroomPaise: 64_900_000,
    maxExShowroomPaise: 96_450_000,
    minOnRoadPaise: 75_500_000,
    maxOnRoadPaise: 112_800_000,
    openPoolCount: 1,
    activePool: {
      id: "p1",
      slug: "mumbai-maruti-swift-open",
      state: "open",
      memberCount: 7,
      minSize: 8,
      targetSize: 12,
    },
    variants: [
      {
        id: "v1",
        name: "VXi 1.2 Petrol MT",
        fuel: "petrol",
        transmission: "MT",
        seating: 5,
        exShowroomPaise: 72_900_000,
        estimatedOnRoadPaise: 85_000_000,
        rtoPaise: 8_000_000,
        insurancePaise: 3_500_000,
        tcsPaise: 0,
        fastagPaise: 50_000,
        isReferenceSeed: true,
      },
    ],
    ...overrides,
  };
}

describe("Car Card View-Model Guard", () => {
  it("formats valid models with brand monogram, honest range, variants, and cohort progress badge", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const card = toValidatedModelCard(makeBaseModel(), "Mumbai");

    expect(card).not.toBeNull();
    expect(card?.monogram).toBe("MS");
    expect(card?.variantCount).toBe(1);
    expect(card?.statusBadge).toEqual({
      kind: "open",
      label: "Open · 7 of 12 joined",
    });
    expect(card?.priceRangeText).not.toContain("₹0");
    expect(warnSpy).not.toHaveBeenCalled();
    warnSpy.mockRestore();
  });

  it("rejects Groupify-style zero-price and zero-variant rows safely", () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const zeroPriceModel = makeBaseModel({
      slug: "broken-zero-price",
      minOnRoadPaise: 0,
    });
    const invertedRangeModel = makeBaseModel({
      slug: "broken-inverted",
      minOnRoadPaise: 100_000_000,
      maxOnRoadPaise: 0,
    });
    const zeroVariantsModel = makeBaseModel({
      slug: "broken-zero-variants",
      variants: [],
    });

    const filtered = filterValidModelCards(
      [makeBaseModel(), zeroPriceModel, invertedRangeModel, zeroVariantsModel],
      "Mumbai"
    );

    expect(filtered).toHaveLength(1);
    expect(filtered[0]?.slug).toBe("maruti-swift");
    expect(warnSpy).toHaveBeenCalledTimes(3);
    warnSpy.mockRestore();
  });

  it("displays 'Bidding live' and 'Start a pool' statuses cleanly", () => {
    const bidding = toValidatedModelCard(
      makeBaseModel({
        activePool: {
          id: "p2",
          slug: "mumbai-tata-nexon",
          state: "bidding",
          memberCount: 10,
          minSize: 8,
          targetSize: 12,
        },
      }),
      "Mumbai"
    );
    expect(bidding?.statusBadge).toEqual({ kind: "bidding", label: "Bidding live" });

    const noPool = toValidatedModelCard(
      makeBaseModel({ openPoolCount: 0, activePool: null }),
      "Mumbai"
    );
    expect(noPool?.statusBadge).toEqual({ kind: "start", label: "Start a pool" });
  });
});
