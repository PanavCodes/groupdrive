import { NextResponse, type NextRequest } from "next/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { getServerDb, schema } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth/session";
import { assertSameOrigin, parseJsonBody, validationErrorResponse } from "@/lib/auth/http";
import { PoolTransitionError, transitionPool } from "@/lib/domain/pool-state";
import { sendNotification } from "@/lib/notify";
import { joinPoolSchema } from "@/lib/validators/forms";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session || session.role !== "buyer") {
    return NextResponse.json(
      { error: "Sign in with +91 mobile OTP as a buyer to join a pool." },
      { status: 401 }
    );
  }
  if (!session.hasVerifiedPhone) {
    return NextResponse.json(
      {
        error: "Verify your +91 mobile number via OTP before joining a buying pool.",
        code: "PHONE_VERIFICATION_REQUIRED",
      },
      { status: 403 }
    );
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = joinPoolSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  const db = await getServerDb();
  const [pool] = await db
    .select({ id: schema.pools.id, modelId: schema.pools.modelId, title: schema.pools.title })
    .from(schema.pools)
    .innerJoin(schema.cities, eq(schema.cities.id, schema.pools.cityId))
    .where(and(eq(schema.pools.id, parsed.data.poolId), eq(schema.cities.slug, LAUNCH_MARKET_CITY_SLUG)))
    .limit(1);

  if (!pool) {
    return NextResponse.json({ error: "Pool not found" }, { status: 404 });
  }

  const [poolVariant] = await db
    .select({ variantId: schema.poolVariants.variantId })
    .from(schema.poolVariants)
    .where(
      and(
        eq(schema.poolVariants.poolId, pool.id),
        eq(schema.poolVariants.variantId, parsed.data.variantId)
      )
    )
    .limit(1);

  if (!poolVariant) {
    return NextResponse.json(
      { error: "Selected car variant is not valid for this pool." },
      { status: 422 }
    );
  }

  // FR-021: one active membership per buyer per model
  if (pool.modelId) {
    const duplicateForModel = await db
      .select({ poolId: schema.poolMembers.poolId })
      .from(schema.poolMembers)
      .innerJoin(schema.pools, eq(schema.pools.id, schema.poolMembers.poolId))
      .where(
        and(
          eq(schema.poolMembers.userId, session.userId),
          eq(schema.pools.modelId, pool.modelId),
          isNull(schema.poolMembers.leftAt),
          sql`${schema.pools.state} IN ('open','locked','bidding','awarded','booking')`,
          sql`${schema.poolMembers.poolId} <> ${pool.id}`
        )
      )
      .limit(1);

    if (duplicateForModel[0]) {
      return NextResponse.json(
        { error: "You already hold an active pool spot for this model." },
        { status: 409 }
      );
    }
  }

  try {
    const nextCount = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${pool.id}))`);

      const [freshPool] = await tx
        .select()
        .from(schema.pools)
        .where(eq(schema.pools.id, pool.id))
        .limit(1);
      if (!freshPool) {
        throw new Error("Pool not found");
      }

      const activeMembers = await tx
        .select({ userId: schema.poolMembers.userId })
        .from(schema.poolMembers)
        .where(and(eq(schema.poolMembers.poolId, pool.id), isNull(schema.poolMembers.leftAt)));

      const alreadyMember = activeMembers.some((m) => m.userId === session.userId);
      const effectiveNextCount = alreadyMember ? activeMembers.length : activeMembers.length + 1;

      if (!alreadyMember) {
        transitionPool(
          {
            id: freshPool.id,
            state: freshPool.state,
            minSize: freshPool.minSize,
            targetSize: freshPool.targetSize,
            maxSize: freshPool.maxSize,
            memberCount: activeMembers.length,
            submittedBidCount: 0,
            confirmedCount: 0,
            verifiedDeliveryCount: 0,
            opensAt: freshPool.opensAt,
            closesAt: freshPool.closesAt,
            biddingEndsAt: freshPool.biddingEndsAt,
            confirmEndsAt: freshPool.confirmEndsAt,
          },
          { type: "JOIN", memberCount: effectiveNextCount },
          new Date()
        );
      } else if (freshPool.state !== "open") {
        throw new PoolTransitionError(
          "INVALID_TRANSITION",
          freshPool.state,
          "JOIN",
          "Pool membership preferences cannot be updated after lock."
        );
      }

      await tx
        .insert(schema.poolMembers)
        .values({
          poolId: pool.id,
          userId: session.userId,
          variantId: parsed.data.variantId,
          colorPref: parsed.data.colorPref || null,
          wantsExchange: parsed.data.wantsExchange,
          wantsFinanceQuote: parsed.data.wantsFinanceQuote,
          joinedAt: new Date(),
          leftAt: null,
        })
        .onConflictDoUpdate({
          target: [schema.poolMembers.poolId, schema.poolMembers.userId],
          set: {
            variantId: parsed.data.variantId,
            colorPref: parsed.data.colorPref || null,
            wantsExchange: parsed.data.wantsExchange,
            wantsFinanceQuote: parsed.data.wantsFinanceQuote,
            joinedAt: new Date(),
            leftAt: null,
          },
        });

      if (parsed.data.referralCode) {
        const referrerId = parsed.data.referralCode;
        if (
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(referrerId) &&
          referrerId !== session.userId
        ) {
          await tx
            .insert(schema.referrals)
            .values({
              referrerId,
              poolId: pool.id,
              referredUserId: session.userId,
              code: referrerId,
            })
            .onConflictDoNothing();
        }
      }

      await tx.insert(schema.auditLog).values({
        actorId: session.userId,
        action: alreadyMember ? "pool_preferences_updated" : "pool_joined",
        entity: "pool",
        entityId: pool.id,
        diff: { variantId: parsed.data.variantId },
      });

      return effectiveNextCount;
    });

    await sendNotification(db, {
      userId: session.userId,
      channel: "whatsapp",
      template: "pool_joined",
      payload: { poolTitle: pool.title, publicHandle: session.publicHandle },
      idempotencyKey: `pool-joined:${pool.id}:${session.userId}`,
    });

    return NextResponse.json({ ok: true, memberCount: nextCount });
  } catch (err) {
    if (err instanceof PoolTransitionError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 409 });
    }
    throw err;
  }
}
