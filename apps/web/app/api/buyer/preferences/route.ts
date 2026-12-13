import { NextResponse, type NextRequest } from "next/server";
import { getServerDb, schema, withRlsContext } from "@/lib/db";
import { getVerifiedSession } from "@/lib/auth/session";
import { assertSameOrigin, parseJsonBody, validationErrorResponse } from "@/lib/auth/http";
import { deletionRequestSchema, notificationPrefsSchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawBody = await parseJsonBody<Record<string, unknown>>(req);
  const db = await getServerDb();

  if (rawBody && "requestType" in rawBody) {
    const parsedDel = deletionRequestSchema.safeParse(rawBody);
    if (!parsedDel.success) {
      return validationErrorResponse(
        parsedDel.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
      );
    }
    await withRlsContext(
      db,
      { role: session.role, userId: session.userId, dealerId: session.dealerId },
      (tx) =>
        tx.insert(schema.deletionRequests).values({
          userId: session.userId,
          requestType: parsedDel.data.requestType,
          notes: parsedDel.data.notes ?? null,
        })
    );
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const parsedPrefs = notificationPrefsSchema.safeParse(rawBody);
  if (!parsedPrefs.success) {
    return validationErrorResponse(
      parsedPrefs.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  await withRlsContext(
    db,
    { role: session.role, userId: session.userId, dealerId: session.dealerId },
    (tx) =>
      tx
        .insert(schema.notificationPreferences)
        .values({
          userId: session.userId,
          whatsappOptIn: parsedPrefs.data.whatsappOptIn,
          smsOptIn: parsedPrefs.data.smsOptIn,
          emailOptIn: parsedPrefs.data.emailOptIn,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: schema.notificationPreferences.userId,
          set: {
            whatsappOptIn: parsedPrefs.data.whatsappOptIn,
            smsOptIn: parsedPrefs.data.smsOptIn,
            emailOptIn: parsedPrefs.data.emailOptIn,
            updatedAt: new Date(),
          },
        })
  );

  return NextResponse.json({ ok: true });
}
