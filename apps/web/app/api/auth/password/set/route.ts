import { NextResponse, type NextRequest } from "next/server";
import { getServerDb } from "@/lib/db";
import { setOrChangeBuyerPassword } from "@/lib/auth/credentials";
import { credentialErrorResponse } from "@/lib/auth/http-errors";
import { getVerifiedSession } from "@/lib/auth/session";
import { hashDeterministicToken } from "@/lib/privacy/crypto";
import {
  assertSameOrigin,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/auth/http";
import { passwordSetSchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in to update your password." }, { status: 401 });
  }
  if (session.role !== "buyer") {
    return NextResponse.json(
      {
        error: "Dealer and ops admin accounts authenticate strictly with +91 OTP and TOTP.",
        code: "ROLE_REQUIRES_OTP",
      },
      { status: 403 }
    );
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = passwordSetSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  try {
    const db = await getServerDb();
    await setOrChangeBuyerPassword(db, {
      userId: session.userId,
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
      currentSessionTokenHash: hashDeterministicToken(session.sid),
    });

    return NextResponse.json({
      ok: true,
      message: "Password saved. Any other active sessions were signed out.",
    });
  } catch (err) {
    const mapped = credentialErrorResponse(err);
    if (mapped) return mapped;
    throw err;
  }
}
