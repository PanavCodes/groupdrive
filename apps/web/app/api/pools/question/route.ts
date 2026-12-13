import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { getServerDb, schema, withRlsContext } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth/session";
import { assertSameOrigin, parseJsonBody, validationErrorResponse } from "@/lib/auth/http";
import { poolQuestionSchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session || (session.role !== "buyer" && session.role !== "dealer")) {
    return NextResponse.json(
      { error: "Sign in to post inside the anonymous pool Q&A thread." },
      { status: 401 }
    );
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = poolQuestionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  const db = await getServerDb();
  let authorHandle = session.publicHandle;
  if (session.role === "dealer" && session.dealerId) {
    const [dealer] = await db
      .select({ displayName: schema.dealers.displayName })
      .from(schema.dealers)
      .where(eq(schema.dealers.id, session.dealerId))
      .limit(1);
    if (dealer) {
      authorHandle = `${dealer.displayName} (Verified)`;
    }
  }

  await withRlsContext(
    db,
    { role: session.role, userId: session.userId, dealerId: session.dealerId },
    (tx) =>
      tx.insert(schema.poolQuestions).values({
        poolId: parsed.data.poolId,
        authorUserId: session.userId,
        authorHandle,
        role: session.role,
        body: parsed.data.body,
      })
  );

  return NextResponse.json({ ok: true }, { status: 201 });
}
