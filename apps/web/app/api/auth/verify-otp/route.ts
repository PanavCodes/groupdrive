import { NextResponse, type NextRequest } from "next/server";
import { getServerDb } from "@/lib/db";
import { OtpAuthError, verifyOtpChallenge } from "@/lib/auth/otp";
import { createServerSession } from "@/lib/auth/session";
import { assertSameOrigin, getClientIp, parseJsonBody, validationErrorResponse } from "@/lib/auth/http";
import { otpVerifySchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = otpVerifySchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  try {
    const db = await getServerDb();
    const { userId, isNewUser } = await verifyOtpChallenge(db, {
      phoneInput: parsed.data.phoneInput,
      code: parsed.data.code,
      fullName: parsed.data.fullName,
      citySlug: parsed.data.citySlug,
      email: parsed.data.email || undefined,
      ipAddress: getClientIp(req),
    });

    const session = await createServerSession(userId);
    return NextResponse.json({
      ok: true,
      isNewUser,
      role: session.role,
      publicHandle: session.publicHandle,
    });
  } catch (err) {
    if (err instanceof OtpAuthError) {
      const status =
        err.code === "RATE_LIMITED"
          ? 429
          : err.code === "ACCOUNT_DELETED"
            ? 403
            : err.code === "SIGNUP_DETAILS_REQUIRED"
              ? 422
              : 400;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    throw err;
  }
}
