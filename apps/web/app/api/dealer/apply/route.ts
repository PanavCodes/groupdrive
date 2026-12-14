import { NextResponse, type NextRequest } from "next/server";
import { eq, inArray, or } from "drizzle-orm";
import { getServerDb, schema } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth/session";
import { assertSameOrigin, parseJsonBody, validationErrorResponse } from "@/lib/auth/http";
import { dealerApplySchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sign in with +91 mobile OTP before submitting a dealership application." },
      { status: 401 }
    );
  }
  if (!session.hasVerifiedPhone) {
    return NextResponse.json(
      {
        error: "Verify your +91 mobile number via OTP before submitting a dealership application.",
        code: "PHONE_VERIFICATION_REQUIRED",
      },
      { status: 403 }
    );
  }
  if (session.role === "admin") {
    return NextResponse.json(
      { error: "Ops admin accounts cannot apply as dealerships." },
      { status: 403 }
    );
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = dealerApplySchema.safeParse(rawBody);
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

  const uniqueBrandIds = Array.from(new Set(parsed.data.brandIds));
  const validBrands = await db
    .select({ id: schema.brands.id })
    .from(schema.brands)
    .where(inArray(schema.brands.id, uniqueBrandIds));
  if (validBrands.length !== uniqueBrandIds.length) {
    return NextResponse.json(
      { error: "One or more selected OEM brands are invalid." },
      { status: 422 }
    );
  }

  const existing = await db
    .select({ id: schema.dealers.id, ownerUserId: schema.dealers.ownerUserId })
    .from(schema.dealers)
    .where(
      or(eq(schema.dealers.ownerUserId, session.userId), eq(schema.dealers.gstin, parsed.data.gstin))
    )
    .limit(1);
  if (existing[0]) {
    return NextResponse.json(
      {
        error:
          existing[0].ownerUserId === session.userId
            ? "A dealership application already exists for this account."
            : "A dealership with this GSTIN is already registered.",
      },
      { status: 409 }
    );
  }

  const dealerId = await db.transaction(async (tx) => {
    const [createdDealer] = await tx
      .insert(schema.dealers)
      .values({
        ownerUserId: session.userId,
        legalName: parsed.data.legalName,
        displayName: parsed.data.displayName,
        gstin: parsed.data.gstin,
        cityId: city.id,
        address: parsed.data.address,
        status: "pending",
      })
      .returning({ id: schema.dealers.id });

    if (!createdDealer) {
      throw new Error("Failed to save dealer application");
    }

    const safeDocKey = `pending/${createdDealer.id}/${parsed.data.authDocFilename}`;
    await tx.insert(schema.dealerBrands).values(
      uniqueBrandIds.map((brandId) => ({
        dealerId: createdDealer.id,
        brandId,
        authDocPath: safeDocKey,
      }))
    );

    await tx
      .update(schema.users)
      .set({ role: "dealer" })
      .where(eq(schema.users.id, session.userId));

    await tx.insert(schema.auditLog).values({
      actorId: session.userId,
      action: "dealer_application_submitted",
      entity: "dealer",
      entityId: createdDealer.id,
      diff: { gstin: parsed.data.gstin, citySlug: city.slug, brands: uniqueBrandIds.length },
    });

    return createdDealer.id;
  });

  return NextResponse.json({ ok: true, dealerId }, { status: 201 });
}
