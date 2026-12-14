import { NextResponse } from "next/server";
import { CredentialAuthError } from "./credentials";
import { getEnv } from "@/lib/validators/env";

const CREDENTIAL_STATUS_BY_CODE: Record<CredentialAuthError["code"], number> = {
  RATE_LIMITED: 429,
  TURNSTILE_FAILED: 403,
  ACCOUNT_DELETED: 403,
  EMAIL_UNVERIFIED: 403,
  REAUTH_REQUIRED: 403,
  ROLE_REQUIRES_OTP: 403,
  INVALID_CREDENTIALS: 401,
  ACCOUNT_CONFLICT: 409,
  PHONE_ALREADY_LINKED: 409,
  BREACHED_PASSWORD: 400,
  INVALID_TOKEN: 400,
};

export function credentialErrorResponse(err: unknown): NextResponse | null {
  if (!(err instanceof CredentialAuthError)) return null;
  const status = CREDENTIAL_STATUS_BY_CODE[err.code] ?? 400;
  return NextResponse.json({ error: err.message, code: err.code }, { status });
}

export function isProdCookie(): boolean {
  return getEnv().NODE_ENV === "production";
}
