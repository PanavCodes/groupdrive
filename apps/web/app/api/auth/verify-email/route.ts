import { NextResponse, type NextRequest } from "next/server";
import { getServerDb } from "@/lib/db";
import { verifyEmailWithToken } from "@/lib/auth/credentials";
import { credentialErrorResponse } from "@/lib/auth/http-errors";
import { createServerSession } from "@/lib/auth/session";
import {
  assertSameOrigin,
  getClientIp,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/auth/http";
import { verifyEmailTokenSchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = verifyEmailTokenSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  try {
    const db = await getServerDb();
    const { userId } = await verifyEmailWithToken(db, {
      token: parsed.data.token,
      ipAddress: getClientIp(req),
    });

    const session = await createServerSession(userId);
    return NextResponse.json({
      ok: true,
      role: session.role,
      publicHandle: session.publicHandle,
      hasVerifiedPhone: session.hasVerifiedPhone,
    });
  } catch (err) {
    const mapped = credentialErrorResponse(err);
    if (mapped) return mapped;
    throw err;
  }
}
