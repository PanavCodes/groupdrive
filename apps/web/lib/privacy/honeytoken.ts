import crypto from "node:crypto";
import { eq, isNull } from "drizzle-orm";
import { schema, type AppDb } from "@/lib/db/client";

/**
 * Generates or returns active canary honeytoken contacts seeded per dealer (`FR-084`).
 * If a dealer leaks or resells their awarded list, calls/messages to the canary identify the leaker.
 */
export async function ensureDealerHoneytoken(
  db: AppDb,
  dealerId: string,
  label = "Auto Canary"
): Promise<{ id: string; virtualNumber: string; label: string }> {
  const existing = await db
    .select({
      id: schema.honeytokens.id,
      virtualNumber: schema.honeytokens.virtualNumber,
      label: schema.honeytokens.label,
    })
    .from(schema.honeytokens)
    .where(eq(schema.honeytokens.dealerId, dealerId))
    .limit(1);

  if (existing[0]) {
    return existing[0];
  }

  const numericSuffix = String(
    100_000 + (crypto.createHash("sha256").update(dealerId).digest().readUInt32BE(0) % 899_999)
  );
  const virtualNumber = `+918040${numericSuffix}`;

  const [created] = await db
    .insert(schema.honeytokens)
    .values({ dealerId, virtualNumber, label })
    .returning({
      id: schema.honeytokens.id,
      virtualNumber: schema.honeytokens.virtualNumber,
      label: schema.honeytokens.label,
    });

  if (!created) {
    throw new Error("Failed to insert dealer honeytoken");
  }
  return created;
}

/**
 * Marks a canary number as triggered and writes a high-severity leak alert into `audit_log`.
 */
export async function triggerHoneytokenAlert(
  db: AppDb,
  params: { virtualNumber: string; notes: string; actorId?: string | null }
): Promise<{ dealerId: string; honeytokenId: string } | null> {
  const rows = await db
    .select({
      id: schema.honeytokens.id,
      dealerId: schema.honeytokens.dealerId,
      triggeredAt: schema.honeytokens.triggeredAt,
    })
    .from(schema.honeytokens)
    .where(eq(schema.honeytokens.virtualNumber, params.virtualNumber))
    .limit(1);

  const token = rows[0];
  if (!token) return null;

  await db
    .update(schema.honeytokens)
    .set({ triggeredAt: new Date(), alertNotes: params.notes })
    .where(eq(schema.honeytokens.id, token.id));

  await db.insert(schema.auditLog).values({
    actorId: params.actorId ?? null,
    action: "honeytoken_triggered",
    entity: "dealer",
    entityId: token.dealerId,
    diff: { honeytokenId: token.id, virtualNumber: params.virtualNumber, notes: params.notes },
  });

  return { dealerId: token.dealerId, honeytokenId: token.id };
}

export async function listActiveHoneytokens(db: AppDb) {
  return db
    .select({
      id: schema.honeytokens.id,
      dealerId: schema.honeytokens.dealerId,
      dealerName: schema.dealers.displayName,
      virtualNumber: schema.honeytokens.virtualNumber,
      label: schema.honeytokens.label,
      triggeredAt: schema.honeytokens.triggeredAt,
      alertNotes: schema.honeytokens.alertNotes,
    })
    .from(schema.honeytokens)
    .innerJoin(schema.dealers, eq(schema.dealers.id, schema.honeytokens.dealerId))
    .where(isNull(schema.honeytokens.triggeredAt));
}
