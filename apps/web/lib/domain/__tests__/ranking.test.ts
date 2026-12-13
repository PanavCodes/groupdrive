import { describe, expect, it } from "vitest";
import { rankBids, type RankableBid, type RankingWeights } from "../ranking";

const defaultWeights: RankingWeights = {
  price: 70,
  delivery: 15,
  rating: 10,
  freebies: 5,
};

function makeBid(overrides: Partial<RankableBid> = {}): RankableBid {
  return {
    bidId: "bid-a",
    dealerId: "dealer-a",
    dealerName: "Westline Motors",
    grossOnRoadPaise: 120_000_000,
    tiers: [
      { minBuyers: 5, discountPaise: 3_000_000 },
      { minBuyers: 10, discountPaise: 5_000_000 },
    ],
    deliveryDays: 20,
    dealerRating: 4.5,
    dealerRatingCount: 12,
    freebiesValuePaise: 150_000,
    submittedAt: new Date("2026-12-10T12:00:00Z"),
    ...overrides,
  };
}

describe("ranking engine", () => {
  it("returns empty array for empty bids and throws on non-positive weights or poolSize", () => {
    expect(rankBids([], defaultWeights, 10)).toEqual([]);
    expect(() =>
      rankBids([makeBid()], { price: 0, delivery: 0, rating: 0, freebies: 0 }, 10)
    ).toThrow();
    expect(() => rankBids([makeBid()], defaultWeights, 0)).toThrow();
  });

  it("ranks bids using weighted net price, delivery, rating, and freebies", () => {
    const bids = [
      makeBid({
        bidId: "bid-expensive",
        grossOnRoadPaise: 125_000_000,
        deliveryDays: 10,
        dealerRating: 5,
        dealerRatingCount: 30,
        freebiesValuePaise: 200_000,
      }),
      makeBid({
        bidId: "bid-best",
        grossOnRoadPaise: 118_000_000,
        deliveryDays: 15,
        dealerRating: 4.6,
        dealerRatingCount: 15,
        freebiesValuePaise: 300_000,
      }),
    ];

    const ranked = rankBids(bids, defaultWeights, 10);
    expect(ranked[0]?.bidId).toBe("bid-best");
    expect(ranked[0]?.rank).toBe(1);
    expect(ranked[0]?.applicableDiscountPaise).toBe(5_000_000);
    expect(ranked[0]?.netOnRoadPaise).toBe(113_000_000);
    expect(ranked[1]?.rank).toBe(2);
    expect(ranked[0]!.totalScore).toBeGreaterThan(ranked[1]!.totalScore);
  });

  it("breaks identical score ties by lower net price, then earlier submission, then bidId", () => {
    const later = makeBid({
      bidId: "bid-z",
      submittedAt: new Date("2026-12-10T14:00:00Z"),
    });
    const earlier = makeBid({
      bidId: "bid-a",
      submittedAt: new Date("2026-12-10T09:00:00Z"),
    });
    const sameTimeB = makeBid({
      bidId: "bid-b",
      submittedAt: new Date("2026-12-10T09:00:00Z"),
    });

    const ranked = rankBids([later, sameTimeB, earlier], defaultWeights, 5);
    expect(ranked.map((b) => b.bidId)).toEqual(["bid-a", "bid-b", "bid-z"]);
  });

  it("handles unrated dealers and zero freebies across all bids cleanly", () => {
    const bid1 = makeBid({
      bidId: "bid-unrated",
      dealerRating: 0,
      dealerRatingCount: 0,
      freebiesValuePaise: 0,
      grossOnRoadPaise: 100_000_000,
    });
    const bid2 = makeBid({
      bidId: "bid-rated",
      dealerRating: 4.5,
      dealerRatingCount: 10,
      freebiesValuePaise: 0,
      grossOnRoadPaise: 102_000_000,
    });

    const ranked = rankBids([bid2, bid1], defaultWeights, 5);
    expect(ranked[0]?.breakdown.ratingScore).toBe(70);
    expect(ranked[0]?.breakdown.freebiesScore).toBe(0);
    expect(ranked[1]?.breakdown.ratingScore).toBe(90);
  });

  it("handles net price tie-breaker when weighted scores match via custom weights", () => {
    const cheaperLowerFreebie = makeBid({
      bidId: "bid-1",
      grossOnRoadPaise: 100_000_000,
      freebiesValuePaise: 0,
      deliveryDays: 20,
      submittedAt: new Date("2026-12-10T15:00:00Z"),
    });
    const pricierMoreFreebie = makeBid({
      bidId: "bid-2",
      grossOnRoadPaise: 110_000_000,
      freebiesValuePaise: 1_000_000,
      deliveryDays: 10,
      submittedAt: new Date("2026-12-10T08:00:00Z"),
    });

    const equalSplit: RankingWeights = { price: 50, delivery: 25, rating: 0, freebies: 25 };
    const ranked = rankBids([pricierMoreFreebie, cheaperLowerFreebie], equalSplit, 5);
    expect(ranked[0]?.bidId).toBe("bid-1");
  });

  it("awards 100 freebiesScore when all bids offer equal positive freebies", () => {
    const single = rankBids([makeBid({ freebiesValuePaise: 500_000 })], defaultWeights, 5);
    expect(single[0]?.breakdown.freebiesScore).toBe(100);
    expect(single[0]?.breakdown.priceScore).toBe(100);
    expect(single[0]?.breakdown.deliveryScore).toBe(100);
  });
});
