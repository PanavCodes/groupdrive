import { NextResponse, type NextRequest } from "next/server";
import { getServerDb } from "@/lib/db";
import { OtpAuthError, requestOtpChallenge } from "@/lib/auth/otp";
import { assertSameOrigin, getClientIp, parseJsonBody, validationErrorResponse } from "@/lib/auth/http";
import { otpRequestSchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = otpRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  try {
    const db = await getServerDb();
    const result = await requestOtpChallenge(db, {
      phoneInput: parsed.data.phoneInput,
      ipAddress: getClientIp(req),
      turnstileToken: parsed.data.turnstileToken,
    });
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof OtpAuthError) {
      const status =
        err.code === "RATE_LIMITED" || err.code === "COOLDOWN_ACTIVE" ? 429 : 400;
      return NextResponse.json({ error: err.message, code: err.code }, { status });
    }
    throw err;
  }
}
