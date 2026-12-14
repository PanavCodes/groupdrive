import { NextResponse, type NextRequest } from "next/server";
import { getServerDb } from "@/lib/db";
import { verifyBuyerReauth } from "@/lib/auth/credentials";
import { issueReauthProofCookie, REAUTH_PROOF_COOKIE } from "@/lib/auth/google";
import { credentialErrorResponse, isProdCookie } from "@/lib/auth/http-errors";
import { getVerifiedSession } from "@/lib/auth/session";
import {
  assertSameOrigin,
  getClientIp,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/auth/http";
import { reauthLinkSchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const session = await getVerifiedSession();
  if (!session || session.role !== "buyer") {
    return NextResponse.json(
      { error: "Sign in as a buyer before re-authenticating." },
      { status: 401 }
    );
  }

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = reauthLinkSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  try {
    const db = await getServerDb();
    await verifyBuyerReauth(db, {
      userId: session.userId,
      method: parsed.data.method,
      currentPassword: parsed.data.method === "password" ? parsed.data.currentPassword : undefined,
      phoneInput: parsed.data.method === "otp" ? parsed.data.phoneInput : undefined,
      code: parsed.data.method === "otp" ? parsed.data.code : undefined,
      ipAddress: getClientIp(req),
    });

    const proof = issueReauthProofCookie(session.userId);
    const res = NextResponse.json({ ok: true });
    res.cookies.set(REAUTH_PROOF_COOKIE, proof, {
      httpOnly: true,
      sameSite: "lax",
      secure: isProdCookie(),
      path: "/",
      maxAge: 300,
    });
    return res;
  } catch (err) {
    const mapped = credentialErrorResponse(err);
    if (mapped) return mapped;
    throw err;
  }
}
