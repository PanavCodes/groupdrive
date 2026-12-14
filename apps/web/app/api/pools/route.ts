import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { getServerDb, schema } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth/session";
import { assertSameOrigin, parseJsonBody, validationErrorResponse } from "@/lib/auth/http";
import { createPoolSchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session || session.role !== "buyer") {
    return NextResponse.json(
      { error: "Sign in as a verified buyer to start a pool." },
      { status: 401 }
    );
  }
  if (!session.hasVerifiedPhone) {
    return NextResponse.json(
      {
        error: "Verify your +91 mobile number via OTP before starting a buying pool.",
        code: "PHONE_VERIFICATION_REQUIRED",
      },
      { status: 403 }
    );
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = createPoolSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  const db = await getServerDb();
  const [city] = await db
    .select()
    .from(schema.cities)
    .where(eq(schema.cities.slug, parsed.data.citySlug))
    .limit(1);
  if (!city) {
    return NextResponse.json({ error: "City unavailable" }, { status: 404 });
  }

  const [model] = await db
    .select({
      id: schema.models.id,
      name: schema.models.name,
      slug: schema.models.slug,
      segment: schema.models.segment,
      brandName: schema.brands.name,
    })
    .from(schema.models)
    .innerJoin(schema.brands, eq(schema.brands.id, schema.models.brandId))
    .where(eq(schema.models.id, parsed.data.modelId))
    .limit(1);
  if (!model) {
    return NextResponse.json({ error: "Model not found" }, { status: 404 });
  }

  const allModelVariants = await db
    .select({ id: schema.variants.id })
    .from(schema.variants)
    .where(eq(schema.variants.modelId, model.id));

  if (!allModelVariants.some((v) => v.id === parsed.data.variantId)) {
    return NextResponse.json(
      { error: "Selected variant does not belong to this car model." },
      { status: 422 }
    );
  }

  // FR-021: ensure buyer does not already hold an active pool spot on this model
  const duplicateForModel = await db
    .select({ poolId: schema.poolMembers.poolId })
    .from(schema.poolMembers)
    .innerJoin(schema.pools, eq(schema.pools.id, schema.poolMembers.poolId))
    .where(
      and(
        eq(schema.poolMembers.userId, session.userId),
        eq(schema.pools.modelId, model.id),
        isNull(schema.poolMembers.leftAt),
        inArray(schema.pools.state, ["open", "locked", "bidding", "awarded", "booking"])
      )
    )
    .limit(1);
  if (duplicateForModel[0]) {
    return NextResponse.json(
      { error: "You already hold an active pool spot for this model." },
      { status: 409 }
    );
  }

  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`${city.id}:${model.id}`}))`);

    const existingPools = await tx
      .select({ id: schema.pools.id, slug: schema.pools.slug })
      .from(schema.pools)
      .where(
        and(
          eq(schema.pools.cityId, city.id),
          eq(schema.pools.modelId, model.id),
          inArray(schema.pools.state, ["open", "locked", "bidding"])
        )
      )
      .limit(1);

    if (existingPools[0]) {
      return {
        id: existingPools[0].id,
        slug: existingPools[0].slug,
        reusedExisting: true as const,
      };
    }

    const now = new Date();
    const closesAt = new Date(now.getTime() + parsed.data.closesInDays * 86_400_000);
    const shortSuffix = crypto.randomBytes(3).toString("hex");
    const slug = `${city.slug}-${model.slug}-${shortSuffix}`;
    const title = `${model.brandName} ${model.name} · ${city.name} Pool`;

    const [created] = await tx
      .insert(schema.pools)
      .values({
        slug,
        title,
        cityId: city.id,
        modelId: model.id,
        segmentFilter: model.segment,
        cycleTag: parsed.data.cycleTag,
        state: "open",
        minSize: 5,
        targetSize: 10,
        maxSize: 25,
        opensAt: now,
        closesAt,
        createdBy: session.userId,
      })
      .returning({ id: schema.pools.id, slug: schema.pools.slug });

    if (!created) {
      throw new Error("Could not create pool");
    }

    await tx
      .insert(schema.poolVariants)
      .values(allModelVariants.map((v) => ({ poolId: created.id, variantId: v.id })))
      .onConflictDoNothing();

    await tx.insert(schema.poolMembers).values({
      poolId: created.id,
      userId: session.userId,
      variantId: parsed.data.variantId,
    });

    await tx.insert(schema.auditLog).values({
      actorId: session.userId,
      action: "pool_created",
      entity: "pool",
      entityId: created.id,
      diff: { citySlug: city.slug, modelId: model.id },
    });

    return {
      id: created.id,
      slug: created.slug,
      reusedExisting: false as const,
    };
  });

  return NextResponse.json(result, { status: result.reusedExisting ? 200 : 201 });
}
