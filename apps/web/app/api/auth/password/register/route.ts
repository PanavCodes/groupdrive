import { NextResponse, type NextRequest } from "next/server";
import { getServerDb } from "@/lib/db";
import { registerWithEmailPassword } from "@/lib/auth/credentials";
import { credentialErrorResponse } from "@/lib/auth/http-errors";
import {
  assertSameOrigin,
  getClientIp,
  parseJsonBody,
  validationErrorResponse,
} from "@/lib/auth/http";
import { passwordRegisterSchema } from "@/lib/validators/forms";

export async function POST(req: NextRequest) {
  const csrfErr = assertSameOrigin(req);
  if (csrfErr) return csrfErr;

  const rawBody = await parseJsonBody<unknown>(req);
  const parsed = passwordRegisterSchema.safeParse(rawBody);
  if (!parsed.success) {
    return validationErrorResponse(
      parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }))
    );
  }

  try {
    const db = await getServerDb();
    const result = await registerWithEmailPassword(db, {
      fullName: parsed.data.fullName,
      email: parsed.data.email,
      password: parsed.data.password,
      citySlug: parsed.data.citySlug,
      ipAddress: getClientIp(req),
      turnstileToken: parsed.data.turnstileToken,
    });

    return NextResponse.json(
      {
        ok: true,
        message: "Account created. Check your email verification link to activate sign-in.",
        ...(result.devSandboxVerifyToken
          ? { devSandboxVerifyToken: result.devSandboxVerifyToken }
          : {}),
      },
      { status: 201 }
    );
  } catch (err) {
    const mapped = credentialErrorResponse(err);
    if (mapped) return mapped;
    throw err;
  }
}
