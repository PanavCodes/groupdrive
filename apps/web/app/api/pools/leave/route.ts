import { NextResponse, type NextRequest } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { getServerDb, schema, withRlsContext } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth/session";
import { assertSameOrigin, parseJsonBody, validationErrorResponse } from "@/lib/auth/http";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";

const leaveSchema = z.object({ poolId: z.string().uuid() });

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session || session.role !== "buyer") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = leaveSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  const db = await getServerDb();
  const [pool] = await db
    .select({ state: schema.pools.state })
    .from(schema.pools)
    .innerJoin(schema.cities, eq(schema.cities.id, schema.pools.cityId))
    .where(and(eq(schema.pools.id, parsed.data.poolId), eq(schema.cities.slug, LAUNCH_MARKET_CITY_SLUG)))
    .limit(1);

  if (!pool || pool.state !== "open") {
    return NextResponse.json(
      { error: "Pool membership cannot be left once the pool is locked or closed." },
      { status: 409 }
    );
  }

  const leftRows = await withRlsContext(db, { role: "buyer", userId: session.userId }, (tx) =>
    tx
      .update(schema.poolMembers)
      .set({ leftAt: new Date() })
      .where(
        and(
          eq(schema.poolMembers.poolId, parsed.data.poolId),
          eq(schema.poolMembers.userId, session.userId),
          isNull(schema.poolMembers.leftAt)
        )
      )
      .returning({ userId: schema.poolMembers.userId })
  );

  if (!leftRows[0]) {
    return NextResponse.json(
      { error: "Active membership not found in this pool." },
      { status: 404 }
    );
  }

  await db.insert(schema.auditLog).values({
    actorId: session.userId,
    action: "pool_left",
    entity: "pool",
    entityId: parsed.data.poolId,
  });

  return NextResponse.json({ ok: true });
}
