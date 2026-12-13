import { NextResponse, type NextRequest } from "next/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { getServerDb, schema, withRlsContext } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth/session";
import { assertSameOrigin, parseJsonBody, validationErrorResponse } from "@/lib/auth/http";
import { type BidLineItemKind, validateBidSubmission } from "@/lib/domain/bid-validation";
import { rupeesToPaise } from "@/lib/money/inr";
import { sendNotification } from "@/lib/notify";
import { submitBidSchema } from "@/lib/validators/forms";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session || session.role !== "dealer" || !session.dealerId) {
    return NextResponse.json(
      { error: "Only verified dealership accounts can submit sealed bids." },
      { status: 403 }
    );
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = submitBidSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  const db = await getServerDb();
  const [dealer] = await db
    .select()
    .from(schema.dealers)
    .where(eq(schema.dealers.id, session.dealerId))
    .limit(1);
  if (!dealer || dealer.status !== "approved") {
    return NextResponse.json(
      { error: "Your dealership verification must be approved before bidding." },
      { status: 403 }
    );
  }

  const [pool] = await db
    .select({
      id: schema.pools.id,
      title: schema.pools.title,
      cityId: schema.pools.cityId,
      citySlug: schema.cities.slug,
      state: schema.pools.state,
      brandId: schema.models.brandId,
    })
    .from(schema.pools)
    .innerJoin(schema.cities, eq(schema.cities.id, schema.pools.cityId))
    .leftJoin(schema.models, eq(schema.models.id, schema.pools.modelId))
    .where(eq(schema.pools.id, parsed.data.poolId))
    .limit(1);

  if (!pool || pool.citySlug !== LAUNCH_MARKET_CITY_SLUG) {
    return NextResponse.json({ error: "Pool not found" }, { status: 404 });
  }
  if (pool.state !== "bidding") {
    return NextResponse.json(
      { error: `Sealed bids accepted only while pool is in "bidding" state (current: ${pool.state}).` },
      { status: 409 }
    );
  }
  if (pool.cityId !== dealer.cityId) {
    return NextResponse.json({ error: "Dealership city does not match pool city" }, { status: 403 });
  }

  if (pool.brandId) {
    const authBrand = await db
      .select()
      .from(schema.dealerBrands)
      .where(
        and(
          eq(schema.dealerBrands.dealerId, dealer.id),
          eq(schema.dealerBrands.brandId, pool.brandId)
        )
      )
      .limit(1);
    if (!authBrand[0]) {
      return NextResponse.json(
        { error: "Dealership is not OEM-authorised for this pool brand." },
        { status: 403 }
      );
    }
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
      { error: "Quoted variant does not belong to this pool." },
      { status: 422 }
    );
  }

  const lineItems: Array<{
    kind: BidLineItemKind;
    label: string;
    amountPaise: number;
    included: boolean;
  }> = [
    { kind: "ex_showroom", label: "Ex-Showroom", amountPaise: rupeesToPaise(parsed.data.exShowroomRupees), included: true },
    { kind: "rto", label: "State RTO & Registration", amountPaise: rupeesToPaise(parsed.data.rtoRupees), included: true },
    { kind: "insurance", label: "1+3 Comprehensive Insurance", amountPaise: rupeesToPaise(parsed.data.insuranceRupees), included: true },
    { kind: "tcs", label: "TCS (Section 206C)", amountPaise: rupeesToPaise(parsed.data.tcsRupees), included: true },
    { kind: "handling", label: "Handling / Prep Fee", amountPaise: rupeesToPaise(parsed.data.handlingRupees), included: true },
    { kind: "fastag", label: "FASTag", amountPaise: rupeesToPaise(parsed.data.fastagRupees), included: true },
  ];

  if (parsed.data.freebiesValueRupees > 0) {
    lineItems.push({
      kind: "accessory",
      label: parsed.data.freebiesLabel?.trim() || "Included Accessories Kit",
      amountPaise: rupeesToPaise(parsed.data.freebiesValueRupees),
      included: true,
    });
  }
  if (parsed.data.optionalWarrantyRupees > 0) {
    lineItems.push({
      kind: "warranty",
      label: "Optional Extended Warranty",
      amountPaise: rupeesToPaise(parsed.data.optionalWarrantyRupees),
      included: false,
    });
  }

  const tiers = parsed.data.tiers.map((t) => ({
    minBuyers: t.minBuyers,
    discountPaise: rupeesToPaise(t.discountRupees),
  }));

  const validation = validateBidSubmission(
    {
      deliveryDays: parsed.data.deliveryDays,
      validUntil: new Date(parsed.data.validUntil),
      noHiddenChargesAttested: parsed.data.noHiddenChargesAttested,
      lineItems,
      tiers,
    },
    new Date(new Date().toISOString().slice(0, 10))
  );

  if (!validation.ok) {
    return validationErrorResponse(validation.errors);
  }

  const dealerId = dealer.id;
  const savedBidId = await withRlsContext(
    db,
    { role: "dealer", userId: session.userId, dealerId },
    async (tx) => {
      const existingBids = await tx
        .select({ id: schema.bids.id })
        .from(schema.bids)
        .where(and(eq(schema.bids.poolId, pool.id), eq(schema.bids.dealerId, dealerId)))
        .limit(1);

      let bidId: string;
      if (existingBids[0]) {
        bidId = existingBids[0].id;
        await tx
          .update(schema.bids)
          .set({
            status: "submitted",
            deliveryDays: parsed.data.deliveryDays,
            validUntil: parsed.data.validUntil,
            terms: parsed.data.terms,
            noHiddenChargesAttested: true,
            updatedAt: new Date(),
          })
          .where(eq(schema.bids.id, bidId));
        await tx.delete(schema.bidTiers).where(eq(schema.bidTiers.bidId, bidId));
        await tx.delete(schema.bidLineItems).where(eq(schema.bidLineItems.bidId, bidId));
      } else {
        const [inserted] = await tx
          .insert(schema.bids)
          .values({
            poolId: pool.id,
            dealerId,
            status: "submitted",
            deliveryDays: parsed.data.deliveryDays,
            validUntil: parsed.data.validUntil,
            terms: parsed.data.terms,
            noHiddenChargesAttested: true,
          })
          .returning({ id: schema.bids.id });
        if (!inserted) throw new Error("Failed to insert sealed bid");
        bidId = inserted.id;
      }

      await tx.insert(schema.bidTiers).values(
        validation.data.sortedTiers.map((t) => ({
          bidId,
          minBuyers: t.minBuyers,
          discountPaise: t.discountPaise,
        }))
      );

      await tx.insert(schema.bidLineItems).values(
        lineItems.map((it) => ({
          bidId,
          variantId: parsed.data.variantId,
          kind: it.kind,
          label: it.label,
          amountPaise: it.amountPaise,
          included: it.included,
        }))
      );

      return bidId;
    }
  );

  // Notify buyers with bid count ONLY (never bid price before award per FR-050)
  const bidCountRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.bids)
    .where(and(eq(schema.bids.poolId, pool.id), sql`${schema.bids.status} <> 'withdrawn'`));
  const bidCount = bidCountRows[0]?.count ?? 1;

  const poolBuyerRows = await db
    .select({ userId: schema.poolMembers.userId })
    .from(schema.poolMembers)
    .where(and(eq(schema.poolMembers.poolId, pool.id), isNull(schema.poolMembers.leftAt)));

  for (const m of poolBuyerRows) {
    await sendNotification(db, {
      userId: m.userId,
      channel: "whatsapp",
      template: "bid_received_count",
      payload: { poolTitle: pool.title, bidCount },
      idempotencyKey: `bid-count:${pool.id}:${bidCount}:${m.userId}`,
    });
  }

  await db.insert(schema.auditLog).values({
    actorId: session.userId,
    action: "sealed_bid_saved",
    entity: "bid",
    entityId: savedBidId,
    diff: { poolId: pool.id, deliveryDays: parsed.data.deliveryDays },
  });

  return NextResponse.json({ ok: true, bidId: savedBidId }, { status: 201 });
}

const withdrawSchema = z.object({ bidId: z.string().uuid() });

export async function DELETE(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session || session.role !== "dealer" || !session.dealerId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = withdrawSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  const db = await getServerDb();
  const [bidPool] = await withRlsContext(
    db,
    { role: "dealer", userId: session.userId, dealerId: session.dealerId },
    (tx) =>
      tx
        .select({
          bidId: schema.bids.id,
          poolId: schema.bids.poolId,
          poolState: schema.pools.state,
        })
        .from(schema.bids)
        .innerJoin(schema.pools, eq(schema.pools.id, schema.bids.poolId))
        .where(
          and(
            eq(schema.bids.id, parsed.data.bidId),
            eq(schema.bids.dealerId, session.dealerId!)
          )
        )
        .limit(1)
  );

  if (!bidPool) {
    return NextResponse.json({ error: "Bid not found" }, { status: 404 });
  }
  if (bidPool.poolState !== "bidding") {
    return NextResponse.json(
      { error: "Bids cannot be withdrawn after the bidding window closes." },
      { status: 409 }
    );
  }

  await withRlsContext(
    db,
    { role: "dealer", userId: session.userId, dealerId: session.dealerId },
    (tx) =>
      tx
        .update(schema.bids)
        .set({ status: "withdrawn", updatedAt: new Date() })
        .where(
          and(
            eq(schema.bids.id, parsed.data.bidId),
            eq(schema.bids.dealerId, session.dealerId!)
          )
        )
  );

  await db.insert(schema.auditLog).values({
    actorId: session.userId,
    action: "sealed_bid_withdrawn",
    entity: "bid",
    entityId: parsed.data.bidId,
    diff: { poolId: bidPool.poolId },
  });

  return NextResponse.json({ ok: true });
}
