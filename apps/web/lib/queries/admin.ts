import { asc, desc, eq, sql } from "drizzle-orm";
import { getServerDb, schema, withRlsContext } from "@/lib/db";
import type { SessionPayload } from "@/lib/auth/session";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";

export async function getAdminConsoleData(session: SessionPayload) {
  if (session.role !== "admin") {
    throw new Error("Admin access required");
  }

  const db = await getServerDb();

  return withRlsContext(db, { role: "admin", userId: session.userId }, async (tx) => {
    const dealers = await tx
      .select({
        id: schema.dealers.id,
        legalName: schema.dealers.legalName,
        displayName: schema.dealers.displayName,
        gstin: schema.dealers.gstin,
        cityName: schema.cities.name,
        status: schema.dealers.status,
        ratingAvg: schema.dealers.ratingAvg,
        ratingCount: schema.dealers.ratingCount,
        createdAt: schema.dealers.createdAt,
      })
      .from(schema.dealers)
      .innerJoin(schema.cities, eq(schema.cities.id, schema.dealers.cityId))
      .where(eq(schema.cities.slug, LAUNCH_MARKET_CITY_SLUG))
      .orderBy(desc(schema.dealers.createdAt));

    const pools = await tx
      .select({
        id: schema.pools.id,
        slug: schema.pools.slug,
        title: schema.pools.title,
        cityName: schema.cities.name,
        state: schema.pools.state,
        minSize: schema.pools.minSize,
        targetSize: schema.pools.targetSize,
        closesAt: schema.pools.closesAt,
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
      .where(eq(schema.cities.slug, LAUNCH_MARKET_CITY_SLUG))
      .orderBy(asc(schema.pools.closesAt));

    const weightsRows = await tx.select().from(schema.rankingWeights).limit(1);
    const weights = weightsRows[0] ?? { id: 1, price: 70, delivery: 15, rating: 10, freebies: 5 };

    const honeytokens = await tx
      .select({
        id: schema.honeytokens.id,
        dealerName: schema.dealers.displayName,
        virtualNumber: schema.honeytokens.virtualNumber,
        label: schema.honeytokens.label,
        triggeredAt: schema.honeytokens.triggeredAt,
        alertNotes: schema.honeytokens.alertNotes,
      })
      .from(schema.honeytokens)
      .innerJoin(schema.dealers, eq(schema.dealers.id, schema.honeytokens.dealerId))
      .innerJoin(schema.cities, eq(schema.cities.id, schema.dealers.cityId))
      .where(eq(schema.cities.slug, LAUNCH_MARKET_CITY_SLUG))
      .orderBy(asc(schema.dealers.displayName));

    const auditEntries = await tx
      .select({
        id: schema.auditLog.id,
        action: schema.auditLog.action,
        entity: schema.auditLog.entity,
        entityId: schema.auditLog.entityId,
        diff: schema.auditLog.diff,
        at: schema.auditLog.at,
      })
      .from(schema.auditLog)
      .orderBy(desc(schema.auditLog.id))
      .limit(35);

    const inquiries = await tx
      .select({
        id: schema.contactInquiries.id,
        referenceCode: schema.contactInquiries.referenceCode,
        name: schema.contactInquiries.name,
        email: schema.contactInquiries.email,
        phoneMasked: schema.contactInquiries.phoneMasked,
        topic: schema.contactInquiries.topic,
        citySlug: schema.contactInquiries.citySlug,
        message: schema.contactInquiries.message,
        status: schema.contactInquiries.status,
        adminNotes: schema.contactInquiries.adminNotes,
        createdAt: schema.contactInquiries.createdAt,
      })
      .from(schema.contactInquiries)
      .orderBy(desc(schema.contactInquiries.createdAt))
      .limit(50);

    const waitlistSummary = await tx
      .select({
        citySlug: schema.cityWaitlist.citySlug,
        cityName: schema.cityWaitlist.cityName,
        totalSignups: sql<number>`count(*)::int`,
      })
      .from(schema.cityWaitlist)
      .groupBy(schema.cityWaitlist.citySlug, schema.cityWaitlist.cityName)
      .orderBy(desc(sql`count(*)::int`));

    const waitlistEntries = await tx
      .select({
        id: schema.cityWaitlist.id,
        cityName: schema.cityWaitlist.cityName,
        contactChannel: schema.cityWaitlist.contactChannel,
        contactMasked: schema.cityWaitlist.contactMasked,
        preferredModel: schema.cityWaitlist.preferredModel,
        createdAt: schema.cityWaitlist.createdAt,
      })
      .from(schema.cityWaitlist)
      .orderBy(desc(schema.cityWaitlist.createdAt))
      .limit(40);

    return {
      dealers,
      pools,
      weights,
      honeytokens,
      auditEntries,
      inquiries,
      waitlistSummary,
      waitlistEntries,
    };
  });
}
