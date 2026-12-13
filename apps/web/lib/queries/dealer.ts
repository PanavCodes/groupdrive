import { and, asc, desc, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { getServerDb, schema, withRlsContext } from "@/lib/db";
import type { SessionPayload } from "@/lib/auth/session";
import { estimateOnRoadPrice, type FuelType } from "@/lib/domain/pricing";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";

export async function getDealerWorkspaceData(session: SessionPayload) {
  const db = await getServerDb();

  const allBrands = await db.select().from(schema.brands).orderBy(asc(schema.brands.name));

  const dealerRows = await db
    .select({
      id: schema.dealers.id,
      displayName: schema.dealers.displayName,
      legalName: schema.dealers.legalName,
      gstin: schema.dealers.gstin,
      cityId: schema.dealers.cityId,
      cityName: schema.cities.name,
      address: schema.dealers.address,
      status: schema.dealers.status,
      rejectionReason: schema.dealers.rejectionReason,
      ratingAvg: schema.dealers.ratingAvg,
      ratingCount: schema.dealers.ratingCount,
    })
    .from(schema.dealers)
    .innerJoin(schema.cities, eq(schema.cities.id, schema.dealers.cityId))
    .where(and(eq(schema.dealers.ownerUserId, session.userId), eq(schema.cities.slug, LAUNCH_MARKET_CITY_SLUG)))
    .limit(1);

  const dealer = dealerRows[0] ?? null;
  if (!dealer) {
    return { dealer: null, brands: allBrands, matchingPools: [], myBids: [], awardedBuyers: [] };
  }

  const dealerBrandRows = await db
    .select({
      brandId: schema.dealerBrands.brandId,
      brandName: schema.brands.name,
    })
    .from(schema.dealerBrands)
    .innerJoin(schema.brands, eq(schema.brands.id, schema.dealerBrands.brandId))
    .where(eq(schema.dealerBrands.dealerId, dealer.id));

  const authorisedBrandIds = dealerBrandRows.map((b) => b.brandId);

  if (dealer.status !== "approved" || authorisedBrandIds.length === 0) {
    return {
      dealer: { ...dealer, authorisedBrands: dealerBrandRows },
      brands: allBrands,
      matchingPools: [],
      myBids: [],
      awardedBuyers: [],
    };
  }

  // FR-031: only pools matching dealer city & brand authorisation
  const poolsRows = await db
    .select({
      id: schema.pools.id,
      slug: schema.pools.slug,
      title: schema.pools.title,
      state: schema.pools.state,
      modelId: schema.pools.modelId,
      modelName: schema.models.name,
      brandId: schema.models.brandId,
      brandName: schema.brands.name,
      cycleTag: schema.pools.cycleTag,
      minSize: schema.pools.minSize,
      targetSize: schema.pools.targetSize,
      closesAt: schema.pools.closesAt,
      biddingEndsAt: schema.pools.biddingEndsAt,
      memberCount: sql<number>`(
        SELECT count(*)::int FROM pool_members pm
        WHERE pm.pool_id = pools.id AND pm.left_at IS NULL
      )`,
    })
    .from(schema.pools)
    .innerJoin(schema.models, eq(schema.models.id, schema.pools.modelId))
    .innerJoin(schema.brands, eq(schema.brands.id, schema.models.brandId))
    .where(
      and(
        eq(schema.pools.cityId, dealer.cityId),
        inArray(schema.models.brandId, authorisedBrandIds),
        inArray(schema.pools.state, ["open", "locked", "bidding", "awarded", "booking"])
      )
    )
    .orderBy(asc(schema.pools.closesAt));

  const matchingPools = [];
  for (const p of poolsRows) {
    const vars = await db
      .select({
        id: schema.variants.id,
        name: schema.variants.name,
        fuel: schema.variants.fuel,
        exShowroomPaise: schema.variantPrices.exShowroomPaise,
      })
      .from(schema.poolVariants)
      .innerJoin(schema.variants, eq(schema.variants.id, schema.poolVariants.variantId))
      .innerJoin(
        schema.variantPrices,
        and(
          eq(schema.variantPrices.variantId, schema.variants.id),
          eq(schema.variantPrices.cityId, dealer.cityId)
        )
      )
      .where(eq(schema.poolVariants.poolId, p.id));

    const variantsWithBench = vars.map((v) => ({
      ...v,
      estimate: estimateOnRoadPrice({
        stateCode: "MH",
        exShowroomPaise: v.exShowroomPaise,
        fuel: (v.fuel as FuelType) || "petrol",
      }),
    }));

    const demandRows = await db
      .select({
        variantName: schema.variants.name,
        count: sql<number>`count(*)::int`,
      })
      .from(schema.poolMembers)
      .innerJoin(schema.variants, eq(schema.variants.id, schema.poolMembers.variantId))
      .where(and(eq(schema.poolMembers.poolId, p.id), isNull(schema.poolMembers.leftAt)))
      .groupBy(schema.variants.name);

    matchingPools.push({
      ...p,
      variants: variantsWithBench,
      demandMix: demandRows,
    });
  }

  // Strictly scoped via RLS to this dealer's own sealed bids (FR-033)
  const myBids = await withRlsContext(
    db,
    { role: "dealer", userId: session.userId, dealerId: dealer.id },
    async (tx) => {
      const rows = await tx
        .select({
          id: schema.bids.id,
          poolId: schema.bids.poolId,
          poolTitle: schema.pools.title,
          poolState: schema.pools.state,
          status: schema.bids.status,
          deliveryDays: schema.bids.deliveryDays,
          validUntil: schema.bids.validUntil,
          terms: schema.bids.terms,
          submittedAt: schema.bids.submittedAt,
        })
        .from(schema.bids)
        .innerJoin(schema.pools, eq(schema.pools.id, schema.bids.poolId))
        .where(eq(schema.bids.dealerId, dealer.id))
        .orderBy(desc(schema.bids.submittedAt));

      const enriched = [];
      for (const b of rows) {
        const tiers = await tx
          .select({
            minBuyers: schema.bidTiers.minBuyers,
            discountPaise: schema.bidTiers.discountPaise,
          })
          .from(schema.bidTiers)
          .where(eq(schema.bidTiers.bidId, b.id))
          .orderBy(asc(schema.bidTiers.minBuyers));
        const items = await tx
          .select({
            kind: schema.bidLineItems.kind,
            label: schema.bidLineItems.label,
            amountPaise: schema.bidLineItems.amountPaise,
            included: schema.bidLineItems.included,
          })
          .from(schema.bidLineItems)
          .where(eq(schema.bidLineItems.bidId, b.id));
        const grossOnRoadPaise = items
          .filter((i) => i.included)
          .reduce((acc, i) => acc + i.amountPaise, 0);
        enriched.push({ ...b, tiers, items, grossOnRoadPaise });
      }
      return enriched;
    }
  );

  // Consented awarded buyer list (NO raw phone — displayName + reveal mode only!)
  const awardedRows = await db
    .select({
      poolId: schema.poolMembers.poolId,
      poolTitle: schema.pools.title,
      bidId: schema.poolMembers.selectedBidId,
      buyerId: schema.poolMembers.userId,
      buyerDisplayName: schema.users.publicDisplayName,
      buyerHandle: schema.users.publicHandle,
      variantName: schema.variants.name,
      confirmedAt: schema.poolMembers.confirmedAt,
    })
    .from(schema.poolMembers)
    .innerJoin(schema.pools, eq(schema.pools.id, schema.poolMembers.poolId))
    .innerJoin(schema.users, eq(schema.users.id, schema.poolMembers.userId))
    .innerJoin(schema.variants, eq(schema.variants.id, schema.poolMembers.variantId))
    .innerJoin(
      schema.bids,
      and(
        eq(schema.bids.id, schema.poolMembers.selectedBidId),
        eq(schema.bids.dealerId, dealer.id),
        eq(schema.bids.status, "won")
      )
    )
    .where(and(isNull(schema.poolMembers.leftAt), isNotNull(schema.poolMembers.confirmedAt)));

  const awardedBuyers = [];
  for (const row of awardedRows) {
    const consentRows = await db
      .select({
        purpose: schema.consents.purpose,
        granted: schema.consents.granted,
      })
      .from(schema.consents)
      .where(
        and(
          eq(schema.consents.userId, row.buyerId),
          eq(schema.consents.targetDealerId, dealer.id),
          inArray(schema.consents.purpose, ["dealer_contact_share", "masked_call_bridge"])
        )
      )
      .orderBy(desc(schema.consents.at))
      .limit(1);

    const latestConsent = consentRows[0];
    if (!latestConsent || !latestConsent.granted) {
      continue;
    }

    awardedBuyers.push({
      poolId: row.poolId,
      poolTitle: row.poolTitle,
      bidId: row.bidId!,
      buyerId: row.buyerId,
      buyerDisplayName: row.buyerDisplayName,
      buyerHandle: row.buyerHandle,
      variantName: row.variantName,
      confirmedAt: row.confirmedAt!,
      allowedMode:
        latestConsent.purpose === "dealer_contact_share"
          ? ("direct" as const)
          : ("masked_call" as const),
    });
  }

  return {
    dealer: { ...dealer, authorisedBrands: dealerBrandRows },
    brands: allBrands,
    matchingPools,
    myBids,
    awardedBuyers,
  };
}
