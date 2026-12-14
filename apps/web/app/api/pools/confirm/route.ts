import { NextResponse, type NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { getServerDb, schema, withRlsContext } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth/session";
import {
  assertSameOrigin,
  getClientIp,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/auth/http";
import { hashDeterministicToken } from "@/lib/privacy/crypto";
import { recordConsent } from "@/lib/privacy/reveal";
import { confirmAwardSchema } from "@/lib/validators/forms";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session || session.role !== "buyer") {
    return NextResponse.json({ error: "Sign in as a pool buyer to confirm award." }, { status: 401 });
  }
  if (!session.hasVerifiedPhone) {
    return NextResponse.json(
      {
        error: "Verify your +91 mobile number via OTP before confirming an awarded bid.",
        code: "PHONE_VERIFICATION_REQUIRED",
      },
      { status: 403 }
    );
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = confirmAwardSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  const db = await getServerDb();
  const [pool] = await db
    .select({ id: schema.pools.id, state: schema.pools.state })
    .from(schema.pools)
    .innerJoin(schema.cities, eq(schema.cities.id, schema.pools.cityId))
    .where(and(eq(schema.pools.id, parsed.data.poolId), eq(schema.cities.slug, LAUNCH_MARKET_CITY_SLUG)))
    .limit(1);

  if (!pool || (pool.state !== "awarded" && pool.state !== "booking")) {
    return NextResponse.json(
      { error: "Pool is not currently in buyer confirmation window." },
      { status: 409 }
    );
  }

  const [bid] = await db
    .select({ id: schema.bids.id, dealerId: schema.bids.dealerId, status: schema.bids.status })
    .from(schema.bids)
    .where(and(eq(schema.bids.id, parsed.data.bidId), eq(schema.bids.poolId, pool.id)))
    .limit(1);

  if (!bid || bid.status === "withdrawn") {
    return NextResponse.json({ error: "Selected bid is unavailable on this pool" }, { status: 404 });
  }

  const existingMembershipRows = await withRlsContext(
    db,
    { role: "buyer", userId: session.userId },
    (tx) =>
      tx
        .select({
          confirmedAt: schema.poolMembers.confirmedAt,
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
  const existingMembership = existingMembershipRows[0];
  if (!existingMembership) {
    return NextResponse.json(
      { error: "Only active members of this pool can confirm a dealer award." },
      { status: 403 }
    );
  }
  if (existingMembership.confirmedAt) {
    return NextResponse.json(
      { error: "You have already confirmed a dealership award for this pool." },
      { status: 409 }
    );
  }

  const ipHash = hashDeterministicToken(getClientIp(req));
  const outcome = await db.transaction(async (tx) => {
    const updatedMember = await tx
      .update(schema.poolMembers)
      .set({ confirmedAt: new Date(), selectedBidId: bid.id })
      .where(
        and(
          eq(schema.poolMembers.poolId, pool.id),
          eq(schema.poolMembers.userId, session.userId),
          isNull(schema.poolMembers.leftAt),
          isNull(schema.poolMembers.confirmedAt)
        )
      )
      .returning({ userId: schema.poolMembers.userId });

    if (!updatedMember[0]) {
      return "CONFLICT" as const;
    }

    await recordConsent(tx as unknown as typeof db, {
      userId: session.userId,
      purpose:
        parsed.data.shareMode === "direct" ? "dealer_contact_share" : "masked_call_bridge",
      targetDealerId: bid.dealerId,
      granted: true,
      ipHash,
    });

    if (pool.state === "awarded") {
      await tx
        .update(schema.pools)
        .set({ state: "booking" })
        .where(eq(schema.pools.id, pool.id));
    }

    await tx
      .update(schema.bids)
      .set({ status: "won" })
      .where(eq(schema.bids.id, bid.id));

    await tx.insert(schema.auditLog).values({
      actorId: session.userId,
      action: "award_confirmed_with_consent",
      entity: "pool",
      entityId: pool.id,
      diff: { bidId: bid.id, dealerId: bid.dealerId, mode: parsed.data.shareMode },
    });

    return "OK" as const;
  });

  if (outcome === "CONFLICT") {
    return NextResponse.json(
      { error: "Booking confirmation already recorded for your membership." },
      { status: 409 }
    );
  }

  return NextResponse.json({ ok: true, mode: parsed.data.shareMode });
}
