import { NextResponse, type NextRequest } from "next/server";
import { getServerDb } from "@/lib/db";
import { resetPasswordWithToken } from "@/lib/auth/credentials";
import { credentialErrorResponse } from "@/lib/auth/http-errors";
import { revokeCurrentSession } from "@/lib/auth/session";
import {
  assertSameOrigin,
  getClientIp,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/auth/http";
import { passwordResetSchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = passwordResetSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  try {
    const db = await getServerDb();
    await resetPasswordWithToken(db, {
      token: parsed.data.token,
      newPassword: parsed.data.newPassword,
      ipAddress: getClientIp(req),
    });

    await revokeCurrentSession();
    return NextResponse.json({
      ok: true,
      message: "Password updated and all active sessions signed out. Sign in with your new password.",
    });
  } catch (err) {
    const mapped = credentialErrorResponse(err);
    if (mapped) return mapped;
    throw err;
  }
}
