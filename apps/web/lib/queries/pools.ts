import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { getServerDb, schema, withRlsContext } from "@/lib/db";
import { getAccountSecuritySummary } from "@/lib/auth/credentials";
import type { SessionPayload } from "@/lib/auth/session";
import { estimateOnRoadPrice, compareBidToFairEstimate, type FuelType } from "@/lib/domain/pricing";
import { rankBids, type RankingWeights, type RankedBid } from "@/lib/domain/ranking";
import type { BidLineItemKind } from "@/lib/domain/bid-validation";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";

export interface PoolListItem {
  id: string;
  slug: string;
  title: string;
  cityName: string;
  citySlug: string;
  modelSlug: string | null;
  modelName: string | null;
  brandName: string | null;
  segmentFilter: string | null;
  cycleTag: string;
  state: string;
  minSize: number;
  targetSize: number;
  maxSize: number | null;
  closesAt: Date;
  biddingEndsAt: Date | null;
  memberCount: number;
  bidCount: number;
  minEstimatedOnRoadPaise: number | null;
}

export async function listPublicPools(filters?: {
  citySlug?: string;
  state?: string;
  segment?: string;
  sort?: "closing" | "members" | "bidding";
}): Promise<PoolListItem[]> {
  const db = await getServerDb();

  const rows = await db
    .select({
      id: schema.pools.id,
      slug: schema.pools.slug,
      title: schema.pools.title,
      cityId: schema.cities.id,
      cityName: schema.cities.name,
      citySlug: schema.cities.slug,
      modelSlug: schema.models.slug,
      modelName: schema.models.name,
      brandName: schema.brands.name,
      segmentFilter: schema.pools.segmentFilter,
      cycleTag: schema.pools.cycleTag,
      state: schema.pools.state,
      minSize: schema.pools.minSize,
      targetSize: schema.pools.targetSize,
      maxSize: schema.pools.maxSize,
      closesAt: schema.pools.closesAt,
      biddingEndsAt: schema.pools.biddingEndsAt,
      memberCount: sql<number>`(
        SELECT count(*)::int FROM pool_members pm
        WHERE pm.pool_id = pools.id AND pm.left_at IS NULL
      )`,
      bidCount: sql<number>`(
        SELECT count(*)::int FROM bids b
        WHERE b.pool_id = pools.id AND b.status <> 'withdrawn'
      )`,
    })
    .from(schema.pools)
    .innerJoin(schema.cities, eq(schema.cities.id, schema.pools.cityId))
    .leftJoin(schema.models, eq(schema.models.id, schema.pools.modelId))
    .leftJoin(schema.brands, eq(schema.brands.id, schema.models.brandId))
    .where(sql`${schema.pools.state} <> 'draft' AND ${schema.cities.slug} = ${LAUNCH_MARKET_CITY_SLUG}`)
    .orderBy(asc(schema.pools.closesAt));

  const enriched: PoolListItem[] = [];
  for (const r of rows) {
    if (filters?.citySlug && filters.citySlug !== "all" && r.citySlug !== filters.citySlug) continue;
    if (filters?.state && filters.state !== "all" && r.state !== filters.state) continue;
    if (
      filters?.segment &&
      filters.segment !== "all" &&
      (r.segmentFilter ?? "").toLowerCase() !== filters.segment.toLowerCase()
    ) {
      continue;
    }

    const priceRows = await db
      .select({
        exShowroomPaise: schema.variantPrices.exShowroomPaise,
        fuel: schema.variants.fuel,
      })
      .from(schema.poolVariants)
      .innerJoin(schema.variants, eq(schema.variants.id, schema.poolVariants.variantId))
      .innerJoin(
        schema.variantPrices,
        and(
          eq(schema.variantPrices.variantId, schema.variants.id),
          eq(schema.variantPrices.cityId, r.cityId)
        )
      )
      .where(eq(schema.poolVariants.poolId, r.id));

    let minOnRoad: number | null = null;
    for (const p of priceRows) {
      const est = estimateOnRoadPrice({
        stateCode: "MH",
        exShowroomPaise: p.exShowroomPaise,
        fuel: (p.fuel as FuelType) || "petrol",
      }).totalOnRoadPaise;
      if (minOnRoad === null || est < minOnRoad) minOnRoad = est;
    }

    enriched.push({
      id: r.id,
      slug: r.slug,
      title: r.title,
      cityName: r.cityName,
      citySlug: r.citySlug,
      modelSlug: r.modelSlug,
      modelName: r.modelName,
      brandName: r.brandName,
      segmentFilter: r.segmentFilter,
      cycleTag: r.cycleTag,
      state: r.state,
      minSize: r.minSize,
      targetSize: r.targetSize,
      maxSize: r.maxSize,
      closesAt: r.closesAt,
      biddingEndsAt: r.biddingEndsAt,
      memberCount: r.memberCount,
      bidCount: r.bidCount,
      minEstimatedOnRoadPaise: minOnRoad,
    });
  }

  if (filters?.sort === "members") {
    enriched.sort((a, b) => b.memberCount - a.memberCount);
  } else if (filters?.sort === "bidding") {
    const rankState = (s: string) => (s === "bidding" ? 0 : s === "awarded" ? 1 : s === "open" ? 2 : 3);
    enriched.sort((a, b) => rankState(a.state) - rankState(b.state) || b.bidCount - a.bidCount);
  }

  return enriched;
}

export interface RankedBidDetailed extends RankedBid {
  terms: string | null;
  validUntil: string;
  noHiddenChargesAttested: boolean;
  status: string;
  fairPriceComparison: {
    savingsPaise: number;
    savingsBps: number;
    verdict: "below_estimate" | "near_estimate" | "above_estimate";
  };
  tiers: Array<{ minBuyers: number; discountPaise: number }>;
  lineItems: Array<{
    kind: BidLineItemKind;
    label: string;
    amountPaise: number;
    included: boolean;
  }>;
}

export async function getPoolDetailForViewer(
  slugOrId: string,
  session: SessionPayload | null
) {
  const db = await getServerDb();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(slugOrId);

  const poolRows = await db
    .select({
      id: schema.pools.id,
      slug: schema.pools.slug,
      title: schema.pools.title,
      cityId: schema.pools.cityId,
      cityName: schema.cities.name,
      citySlug: schema.cities.slug,
      modelId: schema.pools.modelId,
      modelName: schema.models.name,
      modelSlug: schema.models.slug,
      brandName: schema.brands.name,
      segmentFilter: schema.pools.segmentFilter,
      cycleTag: schema.pools.cycleTag,
      state: schema.pools.state,
      minSize: schema.pools.minSize,
      targetSize: schema.pools.targetSize,
      maxSize: schema.pools.maxSize,
      opensAt: schema.pools.opensAt,
      closesAt: schema.pools.closesAt,
      biddingEndsAt: schema.pools.biddingEndsAt,
      confirmEndsAt: schema.pools.confirmEndsAt,
    })
    .from(schema.pools)
    .innerJoin(schema.cities, eq(schema.cities.id, schema.pools.cityId))
    .leftJoin(schema.models, eq(schema.models.id, schema.pools.modelId))
    .leftJoin(schema.brands, eq(schema.brands.id, schema.models.brandId))
    .where(
      and(
        isUuid ? eq(schema.pools.id, slugOrId) : eq(schema.pools.slug, slugOrId),
        eq(schema.cities.slug, LAUNCH_MARKET_CITY_SLUG)
      )
    )
    .limit(1);

  const pool = poolRows[0];
  if (!pool) return null;

  const variantRows = await db
    .select({
      id: schema.variants.id,
      name: schema.variants.name,
      fuel: schema.variants.fuel,
      transmission: schema.variants.transmission,
      exShowroomPaise: schema.variantPrices.exShowroomPaise,
    })
    .from(schema.poolVariants)
    .innerJoin(schema.variants, eq(schema.variants.id, schema.poolVariants.variantId))
    .innerJoin(
      schema.variantPrices,
      and(
        eq(schema.variantPrices.variantId, schema.variants.id),
        eq(schema.variantPrices.cityId, pool.cityId)
      )
    )
    .where(eq(schema.poolVariants.poolId, pool.id))
    .orderBy(asc(schema.variantPrices.exShowroomPaise));

  const variantsWithEstimate = variantRows.map((v) => {
    const fuel = (v.fuel as FuelType) || "petrol";
    const estimate = estimateOnRoadPrice({
      stateCode: "MH",
      exShowroomPaise: v.exShowroomPaise,
      fuel,
    });
    return { ...v, fuel, estimate };
  });

  // Aggregate anonymised demand mix — NEVER exposes buyer names or phone numbers!
  const membersForAggregation = await db
    .select({
      publicHandle: schema.users.publicHandle,
      variantId: schema.poolMembers.variantId,
      variantName: schema.variants.name,
      colorPref: schema.poolMembers.colorPref,
      wantsExchange: schema.poolMembers.wantsExchange,
      wantsFinanceQuote: schema.poolMembers.wantsFinanceQuote,
      joinedAt: schema.poolMembers.joinedAt,
    })
    .from(schema.poolMembers)
    .innerJoin(schema.users, eq(schema.users.id, schema.poolMembers.userId))
    .innerJoin(schema.variants, eq(schema.variants.id, schema.poolMembers.variantId))
    .where(and(eq(schema.poolMembers.poolId, pool.id), isNull(schema.poolMembers.leftAt)))
    .orderBy(desc(schema.poolMembers.joinedAt));

  const variantCounts = new Map<string, number>();
  const variantIdCounts = new Map<string, number>();
  const colorCounts = new Map<string, number>();
  let exchangeInterestCount = 0;
  let financeInterestCount = 0;

  for (const m of membersForAggregation) {
    variantCounts.set(m.variantName, (variantCounts.get(m.variantName) ?? 0) + 1);
    variantIdCounts.set(m.variantId, (variantIdCounts.get(m.variantId) ?? 0) + 1);
    if (m.colorPref) colorCounts.set(m.colorPref, (colorCounts.get(m.colorPref) ?? 0) + 1);
    if (m.wantsExchange) exchangeInterestCount += 1;
    if (m.wantsFinanceQuote) financeInterestCount += 1;
  }

  const questions = await db
    .select({
      id: schema.poolQuestions.id,
      authorHandle: schema.poolQuestions.authorHandle,
      role: schema.poolQuestions.role,
      body: schema.poolQuestions.body,
      createdAt: schema.poolQuestions.createdAt,
    })
    .from(schema.poolQuestions)
    .where(and(eq(schema.poolQuestions.poolId, pool.id), eq(schema.poolQuestions.moderated, false)))
    .orderBy(asc(schema.poolQuestions.createdAt));

  const bidCountRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.bids)
    .where(and(eq(schema.bids.poolId, pool.id), sql`${schema.bids.status} <> 'withdrawn'`));
  const bidCount = bidCountRows[0]?.count ?? 0;

  let myMembership: {
    variantId: string;
    colorPref: string | null;
    wantsExchange: boolean;
    wantsFinanceQuote: boolean;
    confirmedAt: Date | null;
    selectedBidId: string | null;
  } | null = null;

  if (session) {
    const myRows = await withRlsContext(
      db,
      { role: session.role, userId: session.userId, dealerId: session.dealerId },
      (tx) =>
        tx
          .select({
            variantId: schema.poolMembers.variantId,
            colorPref: schema.poolMembers.colorPref,
            wantsExchange: schema.poolMembers.wantsExchange,
            wantsFinanceQuote: schema.poolMembers.wantsFinanceQuote,
            confirmedAt: schema.poolMembers.confirmedAt,
            selectedBidId: schema.poolMembers.selectedBidId,
          })
          .from(schema.poolMembers)
          .where(
            and(
              eq(schema.poolMembers.poolId, pool.id),
              eq(schema.poolMembers.userId, session.userId),
              isNull(schema.poolMembers.leftAt)
            )
          )
          .limit(1)
    );
    myMembership = myRows[0] ?? null;
  }

  // Reveal bids strictly through RLS for awarded/booking/fulfilled pool members or admins!
  let rankedBids: RankedBidDetailed[] = [];
  const weightsRows = await db.select().from(schema.rankingWeights).limit(1);
  const weights: RankingWeights = weightsRows[0] ?? {
    price: 70,
    delivery: 15,
    rating: 10,
    freebies: 5,
  };

  let topRequestedVariantId: string | null = null;
  let topRequestedCount = -1;
  for (const [vid, cnt] of variantIdCounts.entries()) {
    if (cnt > topRequestedCount) {
      topRequestedCount = cnt;
      topRequestedVariantId = vid;
    }
  }
  const defaultVariantBenchmarkPaise =
    (topRequestedVariantId
      ? variantsWithEstimate.find((v) => v.id === topRequestedVariantId)?.estimate.totalOnRoadPaise
      : undefined) ??
    variantsWithEstimate[0]?.estimate.totalOnRoadPaise ??
    140_000_000;
  let fairBenchmarkPaise = defaultVariantBenchmarkPaise;

  if (
    session &&
    (pool.state === "awarded" || pool.state === "booking" || pool.state === "fulfilled") &&
    (session.role === "admin" || myMembership !== null)
  ) {
    const visibleBids = await withRlsContext(
      db,
      { role: session.role, userId: session.userId, dealerId: session.dealerId },
      (tx) =>
        tx
          .select({
            id: schema.bids.id,
            dealerId: schema.bids.dealerId,
            dealerName: schema.dealers.displayName,
            dealerRating: schema.dealers.ratingAvg,
            dealerRatingCount: schema.dealers.ratingCount,
            status: schema.bids.status,
            deliveryDays: schema.bids.deliveryDays,
            validUntil: schema.bids.validUntil,
            terms: schema.bids.terms,
            noHiddenChargesAttested: schema.bids.noHiddenChargesAttested,
            submittedAt: schema.bids.submittedAt,
          })
          .from(schema.bids)
          .innerJoin(schema.dealers, eq(schema.dealers.id, schema.bids.dealerId))
          .where(and(eq(schema.bids.poolId, pool.id), sql`${schema.bids.status} <> 'withdrawn'`))
    );

    const tiersByBid = new Map<string, Array<{ minBuyers: number; discountPaise: number }>>();
    const itemsByBid = new Map<
      string,
      Array<{ kind: BidLineItemKind; label: string; amountPaise: number; included: boolean }>
    >();
    const variantByBid = new Map<string, string>();

    for (const bid of visibleBids) {
      const tiers = await withRlsContext(
        db,
        { role: session.role, userId: session.userId, dealerId: session.dealerId },
        (tx) =>
          tx
            .select({
              minBuyers: schema.bidTiers.minBuyers,
              discountPaise: schema.bidTiers.discountPaise,
            })
            .from(schema.bidTiers)
            .where(eq(schema.bidTiers.bidId, bid.id))
            .orderBy(asc(schema.bidTiers.minBuyers))
      );
      tiersByBid.set(bid.id, tiers);

      const items = await withRlsContext(
        db,
        { role: session.role, userId: session.userId, dealerId: session.dealerId },
        (tx) =>
          tx
            .select({
              variantId: schema.bidLineItems.variantId,
              kind: schema.bidLineItems.kind,
              label: schema.bidLineItems.label,
              amountPaise: schema.bidLineItems.amountPaise,
              included: schema.bidLineItems.included,
            })
            .from(schema.bidLineItems)
            .where(eq(schema.bidLineItems.bidId, bid.id))
      );
      if (items[0]?.variantId) {
        variantByBid.set(bid.id, items[0].variantId);
      }
      itemsByBid.set(
        bid.id,
        items.map((it) => ({
          label: it.label,
          amountPaise: it.amountPaise,
          included: it.included,
          kind: it.kind as BidLineItemKind,
        }))
      );
    }

    if (visibleBids.length > 0) {
      const memberSize = Math.max(1, membersForAggregation.length);
      const ranked = rankBids(
        visibleBids.map((b) => {
          const lineItems = itemsByBid.get(b.id) ?? [];
          const grossOnRoadPaise = lineItems
            .filter((x) => x.included)
            .reduce((acc, x) => acc + x.amountPaise, 0);
          const freebiesValuePaise = lineItems
            .filter(
              (x) => x.included && (x.kind === "accessory" || x.kind === "warranty" || x.kind === "other")
            )
            .reduce((acc, x) => acc + x.amountPaise, 0);
          return {
            bidId: b.id,
            dealerId: b.dealerId,
            dealerName: b.dealerName,
            grossOnRoadPaise,
            tiers: tiersByBid.get(b.id) ?? [],
            deliveryDays: b.deliveryDays,
            dealerRating: Number(b.dealerRating),
            dealerRatingCount: b.dealerRatingCount,
            freebiesValuePaise,
            submittedAt: b.submittedAt,
          };
        }),
        weights,
        memberSize
      );

      rankedBids = ranked.map((r) => {
        const meta = visibleBids.find((b) => b.id === r.bidId)!;
        const quotedVariantId = variantByBid.get(r.bidId);
        const bidBenchmarkPaise =
          (quotedVariantId
            ? variantsWithEstimate.find((v) => v.id === quotedVariantId)?.estimate.totalOnRoadPaise
            : undefined) ?? defaultVariantBenchmarkPaise;
        return {
          ...r,
          terms: meta.terms,
          validUntil: meta.validUntil,
          noHiddenChargesAttested: meta.noHiddenChargesAttested,
          status: meta.status,
          fairPriceComparison: compareBidToFairEstimate(r.netOnRoadPaise, bidBenchmarkPaise),
          tiers: tiersByBid.get(r.bidId) ?? [],
          lineItems: itemsByBid.get(r.bidId) ?? [],
        };
      });

      const topBidVariantId = rankedBids[0] ? variantByBid.get(rankedBids[0].bidId) : undefined;
      if (topBidVariantId) {
        fairBenchmarkPaise =
          variantsWithEstimate.find((v) => v.id === topBidVariantId)?.estimate.totalOnRoadPaise ??
          defaultVariantBenchmarkPaise;
      }
    }
  }

  return {
    pool,
    variants: variantsWithEstimate,
    memberCount: membersForAggregation.length,
    bidCount,
    variantMix: Array.from(variantCounts.entries()).map(([name, count]) => ({ name, count })),
    colorMix: Array.from(colorCounts.entries()).map(([color, count]) => ({ color, count })),
    exchangeInterestCount,
    financeInterestCount,
    recentActivity: membersForAggregation.slice(0, 8).map((m) => ({
      publicHandle: m.publicHandle,
      variantName: m.variantName,
      joinedAt: m.joinedAt,
    })),
    questions,
    myMembership,
    rankedBids,
    rankingWeights: weights,
    fairBenchmarkPaise,
  };
}

export async function getBuyerDashboardData(userId: string) {
  const db = await getServerDb();

  const memberships = await withRlsContext(db, { role: "buyer", userId }, (tx) =>
    tx
      .select({
        poolId: schema.pools.id,
        poolSlug: schema.pools.slug,
        poolTitle: schema.pools.title,
        poolState: schema.pools.state,
        cityName: schema.cities.name,
        variantName: schema.variants.name,
        joinedAt: schema.poolMembers.joinedAt,
        confirmedAt: schema.poolMembers.confirmedAt,
        selectedBidId: schema.poolMembers.selectedBidId,
        closesAt: schema.pools.closesAt,
        minSize: schema.pools.minSize,
        targetSize: schema.pools.targetSize,
      })
      .from(schema.poolMembers)
      .innerJoin(schema.pools, eq(schema.pools.id, schema.poolMembers.poolId))
      .innerJoin(schema.cities, eq(schema.cities.id, schema.pools.cityId))
      .innerJoin(schema.variants, eq(schema.variants.id, schema.poolMembers.variantId))
      .where(
        and(
          eq(schema.poolMembers.userId, userId),
          isNull(schema.poolMembers.leftAt),
          eq(schema.cities.slug, LAUNCH_MARKET_CITY_SLUG)
        )
      )
      .orderBy(desc(schema.poolMembers.joinedAt))
  );

  const prefsRows = await withRlsContext(db, { role: "buyer", userId }, (tx) =>
    tx
      .select()
      .from(schema.notificationPreferences)
      .where(eq(schema.notificationPreferences.userId, userId))
      .limit(1)
  );

  const recentConsents = await withRlsContext(db, { role: "buyer", userId }, (tx) =>
    tx
      .select({
        id: schema.consents.id,
        purpose: schema.consents.purpose,
        policyVersion: schema.consents.policyVersion,
        granted: schema.consents.granted,
        at: schema.consents.at,
      })
      .from(schema.consents)
      .where(eq(schema.consents.userId, userId))
      .orderBy(desc(schema.consents.at))
      .limit(10)
  );

  const referralRows = await withRlsContext(db, { role: "buyer", userId }, (tx) =>
    tx
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.referrals)
      .where(eq(schema.referrals.referrerId, userId))
  );

  const deletionReqs = await withRlsContext(db, { role: "buyer", userId }, (tx) =>
    tx
      .select({
        id: schema.deletionRequests.id,
        requestType: schema.deletionRequests.requestType,
        status: schema.deletionRequests.status,
        createdAt: schema.deletionRequests.createdAt,
      })
      .from(schema.deletionRequests)
      .where(eq(schema.deletionRequests.userId, userId))
      .orderBy(desc(schema.deletionRequests.createdAt))
  );

  const securitySummary = await getAccountSecuritySummary(db, userId);

  return {
    memberships,
    preferences: prefsRows[0] ?? { whatsappOptIn: true, smsOptIn: true, emailOptIn: false },
    recentConsents,
    referralCount: referralRows[0]?.count ?? 0,
    deletionRequests: deletionReqs,
    securitySummary,
  };
}
