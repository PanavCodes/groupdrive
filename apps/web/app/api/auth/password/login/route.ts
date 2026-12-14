import { NextResponse, type NextRequest } from "next/server";
import { getServerDb } from "@/lib/db";
import { loginWithPassword } from "@/lib/auth/credentials";
import { credentialErrorResponse } from "@/lib/auth/http-errors";
import { createServerSession } from "@/lib/auth/session";
import {
  assertSameOrigin,
  getClientIp,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/auth/http";
import { passwordLoginSchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = passwordLoginSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  try {
    const db = await getServerDb();
    const { userId } = await loginWithPassword(db, {
      identifier: parsed.data.identifier,
      password: parsed.data.password,
      ipAddress: getClientIp(req),
      turnstileToken: parsed.data.turnstileToken,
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
