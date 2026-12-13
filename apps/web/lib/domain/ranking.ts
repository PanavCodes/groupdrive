import { resolveTierDiscount, type BidTierInput } from "./bid-validation";

export interface RankingWeights {
  price: number;
  delivery: number;
  rating: number;
  freebies: number;
}

export interface RankableBid {
  bidId: string;
  dealerId: string;
  dealerName: string;
  grossOnRoadPaise: number;
  tiers: BidTierInput[];
  deliveryDays: number;
  dealerRating: number;
  dealerRatingCount: number;
  freebiesValuePaise: number;
  submittedAt: Date;
}

export interface RankedBidBreakdown {
  priceScore: number;
  deliveryScore: number;
  ratingScore: number;
  freebiesScore: number;
}

export interface RankedBid {
  rank: number;
  bidId: string;
  dealerId: string;
  dealerName: string;
  applicableDiscountPaise: number;
  netOnRoadPaise: number;
  deliveryDays: number;
  dealerRating: number;
  freebiesValuePaise: number;
  submittedAt: Date;
  totalScore: number;
  breakdown: RankedBidBreakdown;
}

const UNRATED_PRIOR_SCORE = 70; // 3.5 / 5.0 neutral prior for newly verified dealers

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Deterministically ranks sealed dealer bids using admin-configured weights.
 * Ties break by lowest net on-road price, then earliest submission timestamp, then bidId.
 */
export function rankBids(
  bids: readonly RankableBid[],
  weights: RankingWeights,
  poolSize: number
): RankedBid[] {
  if (poolSize < 1) {
    throw new Error("poolSize must be at least 1");
  }
  const weightSum = weights.price + weights.delivery + weights.rating + weights.freebies;
  if (weightSum <= 0) {
    throw new Error("Ranking weights sum must be positive");
  }

  if (bids.length === 0) {
    return [];
  }

  const enriched = bids.map((bid) => {
    const applicableDiscountPaise = resolveTierDiscount(bid.tiers, poolSize);
    const netOnRoadPaise = Math.max(0, bid.grossOnRoadPaise - applicableDiscountPaise);
    return { ...bid, applicableDiscountPaise, netOnRoadPaise };
  });

  const prices = enriched.map((b) => b.netOnRoadPaise);
  const deliveries = enriched.map((b) => b.deliveryDays);
  const freebies = enriched.map((b) => b.freebiesValuePaise);

  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const minDelivery = Math.min(...deliveries);
  const maxDelivery = Math.max(...deliveries);
  const minFreebie = Math.min(...freebies);
  const maxFreebie = Math.max(...freebies);

  const scored = enriched.map((bid) => {
    const priceScore =
      maxPrice === minPrice
        ? 100
        : ((maxPrice - bid.netOnRoadPaise) / (maxPrice - minPrice)) * 100;

    const deliveryScore =
      maxDelivery === minDelivery
        ? 100
        : ((maxDelivery - bid.deliveryDays) / (maxDelivery - minDelivery)) * 100;

    const ratingScore =
      bid.dealerRatingCount === 0
        ? UNRATED_PRIOR_SCORE
        : Math.max(0, Math.min(100, (bid.dealerRating / 5) * 100));

    const freebiesScore =
      maxFreebie === minFreebie
        ? maxFreebie > 0
          ? 100
          : 0
        : ((bid.freebiesValuePaise - minFreebie) / (maxFreebie - minFreebie)) * 100;

    const totalScore = round2(
      (priceScore * weights.price +
        deliveryScore * weights.delivery +
        ratingScore * weights.rating +
        freebiesScore * weights.freebies) /
        weightSum
    );

    return {
      bidId: bid.bidId,
      dealerId: bid.dealerId,
      dealerName: bid.dealerName,
      applicableDiscountPaise: bid.applicableDiscountPaise,
      netOnRoadPaise: bid.netOnRoadPaise,
      deliveryDays: bid.deliveryDays,
      dealerRating: bid.dealerRating,
      freebiesValuePaise: bid.freebiesValuePaise,
      submittedAt: bid.submittedAt,
      totalScore,
      breakdown: {
        priceScore: round2(priceScore),
        deliveryScore: round2(deliveryScore),
        ratingScore: round2(ratingScore),
        freebiesScore: round2(freebiesScore),
      },
    };
  });

  scored.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (a.netOnRoadPaise !== b.netOnRoadPaise) return a.netOnRoadPaise - b.netOnRoadPaise;
    const timeDiff = a.submittedAt.getTime() - b.submittedAt.getTime();
    if (timeDiff !== 0) return timeDiff;
    return a.bidId.localeCompare(b.bidId);
  });

  return scored.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}
