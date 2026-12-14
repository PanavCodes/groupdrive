import { NextResponse, type NextRequest } from "next/server";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getServerDb, schema, withRlsContext } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth/session";
import { assertSameOrigin, parseJsonBody, validationErrorResponse } from "@/lib/auth/http";
import { PoolTransitionError, transitionPool } from "@/lib/domain/pool-state";
import { rankBids } from "@/lib/domain/ranking";
import type { BidLineItemKind } from "@/lib/domain/bid-validation";
import { sendNotification } from "@/lib/notify";
import { ensureDealerHoneytoken, triggerHoneytokenAlert } from "@/lib/privacy/honeytoken";
import {
  CONTACT_INQUIRY_STATUSES,
  adminRankingWeightsSchema,
} from "@/lib/validators/forms";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";

const adminActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("verify_dealer"),
    dealerId: z.string().uuid(),
    status: z.enum(["approved", "rejected", "suspended"]),
    reason: z.string().trim().max(240).optional(),
  }),
  z.object({
    action: z.literal("transition_pool"),
    poolId: z.string().uuid(),
    event: z.enum(["START_BIDDING", "AWARD", "CANCEL", "TIME_TICK"]),
    reason: z.string().trim().max(240).optional(),
  }),
  z.object({
    action: z.literal("update_weights"),
    weights: adminRankingWeightsSchema,
  }),
  z.object({
    action: z.literal("trigger_honeytoken"),
    virtualNumber: z.string().min(8),
    notes: z.string().trim().min(3).max(240),
  }),
  z.object({
    action: z.literal("triage_inquiry"),
    inquiryId: z.string().uuid(),
    status: z.enum(CONTACT_INQUIRY_STATUSES),
    adminNotes: z.string().trim().max(300).optional(),
  }),
]);

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Admin permissions required" }, { status: 403 });
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = adminActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  const db = await getServerDb();
  const payload = parsed.data;

  if (payload.action === "verify_dealer") {
    await withRlsContext(db, { role: "admin", userId: session.userId }, async (tx) => {
      await tx
        .update(schema.dealers)
        .set({
          status: payload.status,
          rejectionReason: payload.reason ?? null,
          verifiedAt: payload.status === "approved" ? new Date() : null,
        })
        .where(eq(schema.dealers.id, payload.dealerId));

      if (payload.status === "approved") {
        await ensureDealerHoneytoken(tx, payload.dealerId);
      }

      await tx.insert(schema.auditLog).values({
        actorId: session.userId,
        action: `dealer_status_${payload.status}`,
        entity: "dealer",
        entityId: payload.dealerId,
        diff: { reason: payload.reason ?? null },
      });
    });

    return NextResponse.json({ ok: true });
  }

  if (payload.action === "update_weights") {
    await withRlsContext(db, { role: "admin", userId: session.userId }, async (tx) => {
      await tx
        .insert(schema.rankingWeights)
        .values({ id: 1, ...payload.weights })
        .onConflictDoUpdate({
          target: schema.rankingWeights.id,
          set: payload.weights,
        });

      await tx.insert(schema.auditLog).values({
        actorId: session.userId,
        action: "ranking_weights_updated",
        entity: "ranking_weights",
        entityId: "1",
        diff: payload.weights,
      });
    });
    return NextResponse.json({ ok: true });
  }

  if (payload.action === "trigger_honeytoken") {
    const res = await withRlsContext(db, { role: "admin", userId: session.userId }, (tx) =>
      triggerHoneytokenAlert(tx, {
        virtualNumber: payload.virtualNumber,
        notes: payload.notes,
        actorId: session.userId,
      })
    );
    if (!res) {
      return NextResponse.json({ error: "Honeytoken number not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, dealerId: res.dealerId });
  }

  if (payload.action === "triage_inquiry") {
    const updatedRows = await withRlsContext(db, { role: "admin", userId: session.userId }, async (tx) => {
      const rows = await tx
        .update(schema.contactInquiries)
        .set({
          status: payload.status,
          adminNotes: payload.adminNotes ?? null,
          updatedAt: new Date(),
        })
        .where(eq(schema.contactInquiries.id, payload.inquiryId))
        .returning({ id: schema.contactInquiries.id, referenceCode: schema.contactInquiries.referenceCode });

      if (rows[0]) {
        await tx.insert(schema.auditLog).values({
          actorId: session.userId,
          action: `inquiry_status_${payload.status}`,
          entity: "contact_inquiry",
          entityId: rows[0].id,
          diff: { referenceCode: rows[0].referenceCode, status: payload.status },
        });
      }
      return rows;
    });
    if (updatedRows.length === 0) {
      return NextResponse.json({ error: "Inquiry not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  }

  // transition_pool
  const [pool] = await db
    .select({
      id: schema.pools.id,
      title: schema.pools.title,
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
    .where(and(eq(schema.pools.id, payload.poolId), eq(schema.cities.slug, LAUNCH_MARKET_CITY_SLUG)))
    .limit(1);
  if (!pool) {
    return NextResponse.json({ error: "Pool not found" }, { status: 404 });
  }

  const memberCountRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.poolMembers)
    .where(and(eq(schema.poolMembers.poolId, pool.id), isNull(schema.poolMembers.leftAt)));
  const memberCount = memberCountRows[0]?.count ?? 0;

  const submittedBids = await db
    .select({
      id: schema.bids.id,
      dealerId: schema.bids.dealerId,
      dealerName: schema.dealers.displayName,
      dealerRating: schema.dealers.ratingAvg,
      dealerRatingCount: schema.dealers.ratingCount,
      deliveryDays: schema.bids.deliveryDays,
      submittedAt: schema.bids.submittedAt,
    })
    .from(schema.bids)
    .innerJoin(schema.dealers, eq(schema.dealers.id, schema.bids.dealerId))
    .where(and(eq(schema.bids.poolId, pool.id), sql`${schema.bids.status} <> 'withdrawn'`));

  const confirmedRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.poolMembers)
    .where(and(eq(schema.poolMembers.poolId, pool.id), sql`${schema.poolMembers.confirmedAt} IS NOT NULL`));

  const deliveryRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.deliveries)
    .where(eq(schema.deliveries.poolId, pool.id));

  const now = new Date();
  let nextSnapshot;
  try {
    const eventObj =
      payload.event === "START_BIDDING"
        ? { type: "START_BIDDING" as const }
        : payload.event === "AWARD"
          ? { type: "AWARD" as const, submittedBidCount: submittedBids.length }
          : payload.event === "CANCEL"
            ? { type: "CANCEL" as const, reason: payload.reason || "Admin moderation" }
            : { type: "TIME_TICK" as const };

    nextSnapshot = transitionPool(
      {
        id: pool.id,
        state: pool.state,
        minSize: pool.minSize,
        targetSize: pool.targetSize,
        maxSize: pool.maxSize,
        memberCount,
        submittedBidCount: submittedBids.length,
        confirmedCount: confirmedRows[0]?.count ?? 0,
        verifiedDeliveryCount: deliveryRows[0]?.count ?? 0,
        opensAt: pool.opensAt,
        closesAt: pool.closesAt,
        biddingEndsAt: pool.biddingEndsAt,
        confirmEndsAt: pool.confirmEndsAt,
      },
      eventObj,
      now
    );
  } catch (err) {
    if (err instanceof PoolTransitionError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 409 });
    }
    throw err;
  }

  await withRlsContext(db, { role: "admin", userId: session.userId }, async (tx) => {
    await tx
      .update(schema.pools)
      .set({
        state: nextSnapshot.state,
        biddingEndsAt: nextSnapshot.biddingEndsAt,
        confirmEndsAt: nextSnapshot.confirmEndsAt,
      })
      .where(eq(schema.pools.id, pool.id));

    if (nextSnapshot.state === "awarded" && submittedBids.length > 0) {
      const weightsRows = await tx.select().from(schema.rankingWeights).limit(1);
      const weights = weightsRows[0] ?? { price: 70, delivery: 15, rating: 10, freebies: 5 };

      const rankInputs = [];
      for (const b of submittedBids) {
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
            amountPaise: schema.bidLineItems.amountPaise,
            included: schema.bidLineItems.included,
          })
          .from(schema.bidLineItems)
          .where(eq(schema.bidLineItems.bidId, b.id));

        const grossOnRoadPaise = items
          .filter((i) => i.included)
          .reduce((acc, i) => acc + i.amountPaise, 0);
        const freebiesValuePaise = items
          .filter(
            (i) =>
              i.included &&
              (["accessory", "warranty", "other"] as BidLineItemKind[]).includes(
                i.kind as BidLineItemKind
              )
          )
          .reduce((acc, i) => acc + i.amountPaise, 0);

        rankInputs.push({
          bidId: b.id,
          dealerId: b.dealerId,
          dealerName: b.dealerName,
          grossOnRoadPaise,
          tiers,
          deliveryDays: b.deliveryDays,
          dealerRating: Number(b.dealerRating),
          dealerRatingCount: b.dealerRatingCount,
          freebiesValuePaise,
          submittedAt: b.submittedAt,
        });
      }

      const ranked = rankBids(rankInputs, weights, Math.max(1, memberCount));
      for (const r of ranked) {
        await tx
          .insert(schema.bidScores)
          .values({
            bidId: r.bidId,
            total: String(r.totalScore),
            netOnRoadPaise: r.netOnRoadPaise,
            applicableDiscountPaise: r.applicableDiscountPaise,
            breakdown: r.breakdown,
          })
          .onConflictDoUpdate({
            target: schema.bidScores.bidId,
            set: {
              total: String(r.totalScore),
              netOnRoadPaise: r.netOnRoadPaise,
              applicableDiscountPaise: r.applicableDiscountPaise,
              breakdown: r.breakdown,
              computedAt: now,
            },
          });

        await tx
          .update(schema.bids)
          .set({ status: r.rank === 1 ? "won" : "lost" })
          .where(eq(schema.bids.id, r.bidId));
      }

      const memberRows = await tx
        .select({ userId: schema.poolMembers.userId })
        .from(schema.poolMembers)
        .where(and(eq(schema.poolMembers.poolId, pool.id), isNull(schema.poolMembers.leftAt)));

      for (const m of memberRows) {
        await sendNotification(db, {
          userId: m.userId,
          channel: "whatsapp",
          template: "pool_awarded",
          payload: { poolTitle: pool.title, topDealer: ranked[0]?.dealerName ?? "Winning Dealer" },
          idempotencyKey: `pool-awarded:${pool.id}:${m.userId}`,
        });
      }
    }

    await tx.insert(schema.auditLog).values({
      actorId: session.userId,
      action: `pool_transition_${payload.event.toLowerCase()}`,
      entity: "pool",
      entityId: pool.id,
      diff: { from: pool.state, to: nextSnapshot.state },
    });
  });

  return NextResponse.json({ ok: true, state: nextSnapshot.state });
}
