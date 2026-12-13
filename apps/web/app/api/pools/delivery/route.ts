import { NextResponse, type NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getServerDb, schema, withRlsContext } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth/session";
import { assertSameOrigin, parseJsonBody, validationErrorResponse } from "@/lib/auth/http";

const deliverySchema = z.object({
  poolId: z.string().uuid(),
  bidId: z.string().uuid(),
  deliveredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  invoiceFilename: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]+\.(pdf|png|jpg|jpeg)$/i, "Provide invoice filename (.pdf, .png, .jpg)")
    .refine((v) => !v.includes(".."), "Invalid invoice filename"),
});

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session || session.role !== "buyer") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = deliverySchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  const db = await getServerDb();
  const [member] = await db
    .select()
    .from(schema.poolMembers)
    .where(
      and(
        eq(schema.poolMembers.poolId, parsed.data.poolId),
        eq(schema.poolMembers.userId, session.userId),
        isNull(schema.poolMembers.leftAt)
      )
    )
    .limit(1);

  if (!member || !member.confirmedAt) {
    return NextResponse.json(
      { error: "Only confirmed pool members can record vehicle delivery." },
      { status: 403 }
    );
  }

  if (member.selectedBidId && parsed.data.bidId !== member.selectedBidId) {
    return NextResponse.json(
      { error: "Delivery proof must reference the confirmed dealership bid." },
      { status: 422 }
    );
  }

  const safePath = `deliveries/${parsed.data.poolId}/${session.userId}/${parsed.data.invoiceFilename}`;
  await withRlsContext(db, { role: "buyer", userId: session.userId }, (tx) =>
    tx
      .insert(schema.deliveries)
      .values({
        poolId: parsed.data.poolId,
        userId: session.userId,
        bidId: parsed.data.bidId,
        invoicePath: safePath,
        deliveredOn: parsed.data.deliveredOn,
      })
      .onConflictDoUpdate({
        target: [schema.deliveries.poolId, schema.deliveries.userId],
        set: {
          invoicePath: safePath,
          deliveredOn: parsed.data.deliveredOn,
        },
      })
  );

  await db.insert(schema.auditLog).values({
    actorId: session.userId,
    action: "delivery_proof_submitted",
    entity: "pool",
    entityId: parsed.data.poolId,
    diff: { deliveredOn: parsed.data.deliveredOn },
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
