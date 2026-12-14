import { NextResponse, type NextRequest } from "next/server";
import { getServerDb } from "@/lib/db";
import { linkVerifiedPhoneToUser } from "@/lib/auth/credentials";
import { credentialErrorResponse } from "@/lib/auth/http-errors";
import { createServerSession, getVerifiedSession } from "@/lib/auth/session";
import {
  assertSameOrigin,
  getClientIp,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/auth/http";
import { linkPhoneOtpSchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session || session.role !== "buyer") {
    return NextResponse.json(
      { error: "Sign in as a buyer before linking a +91 mobile number." },
      { status: 401 }
    );
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = linkPhoneOtpSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  try {
    const db = await getServerDb();
    const { maskedPhone } = await linkVerifiedPhoneToUser(db, {
      userId: session.userId,
      phoneInput: parsed.data.phoneInput,
      code: parsed.data.code,
      ipAddress: getClientIp(req),
    });

    const refreshed = await createServerSession(session.userId);
    return NextResponse.json({
      ok: true,
      maskedPhone,
      hasVerifiedPhone: refreshed.hasVerifiedPhone,
      publicHandle: refreshed.publicHandle,
    });
  } catch (err) {
    const mapped = credentialErrorResponse(err);
    if (mapped) return mapped;
    throw err;
  }
}
