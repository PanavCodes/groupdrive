import { OAuth2RequestError } from "arctic";
import { NextResponse, type NextRequest } from "next/server";
import {
  getGoogleOAuthClient,
  GoogleAuthError,
  isGoogleOAuthConfigured,
  linkGoogleIdentityToUser,
  OAUTH_STATE_COOKIE,
  readSignedGoogleOAuthState,
  REAUTH_PROOF_COOKIE,
  resolveGoogleBuyerLogin,
  timingSafeStringEqual,
  verifyGoogleIdToken,
  verifyReauthProofCookie,
} from "@/lib/auth/google";
import { getClientIp, sanitizeRedirectPath } from "@/lib/auth/http";
import { isProdCookie } from "@/lib/auth/http-errors";
import { createServerSession, getVerifiedSession } from "@/lib/auth/session";
import { getServerDb } from "@/lib/db";
import { getEnv } from "@/lib/validators/env";

function redirectWithClearedOAuthCookies(pathWithQuery: string, clearReauth = false): NextResponse {
  const dest = new URL(pathWithQuery, getEnv().NEXT_PUBLIC_SITE_URL);
  const res = NextResponse.redirect(dest);
  res.cookies.set(OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: isProdCookie(),
    path: "/",
    maxAge: 0,
  });
  if (clearReauth) {
    res.cookies.set(REAUTH_PROOF_COOKIE, "", {
      httpOnly: true,
      sameSite: "lax",
      secure: isProdCookie(),
      path: "/",
      maxAge: 0,
    });
  }
  return res;
}

export async function GET(req: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return redirectWithClearedOAuthCookies("/login?error=google_not_configured");
  }

  const search = req.nextUrl.searchParams;
  const oauthError = search.get("error");
  if (oauthError) {
    return redirectWithClearedOAuthCookies("/login?error=google_cancelled", true);
  }

  const code = search.get("code");
  const state = search.get("state");
  const savedState = readSignedGoogleOAuthState(req.cookies.get(OAUTH_STATE_COOKIE)?.value);

  if (!code || !state || !savedState || !timingSafeStringEqual(state, savedState.state)) {
    return redirectWithClearedOAuthCookies("/login?error=google_state_invalid", true);
  }

  try {
    const google = getGoogleOAuthClient();
    const tokens = await google.validateAuthorizationCode(code, savedState.codeVerifier);
    const idToken = tokens.idToken();
    const claims = await verifyGoogleIdToken(idToken, { expectedNonce: savedState.nonce });
    const db = await getServerDb();
    const ipAddress = getClientIp(req);

    if (savedState.intent === "link") {
      const session = await getVerifiedSession();
      const reauthCookie = req.cookies.get(REAUTH_PROOF_COOKIE)?.value;
      if (
        !session ||
        session.role !== "buyer" ||
        !savedState.linkUserId ||
        session.userId !== savedState.linkUserId ||
        !verifyReauthProofCookie(reauthCookie, session.userId)
      ) {
        return redirectWithClearedOAuthCookies("/dashboard?error=reauth_required", true);
      }

      await linkGoogleIdentityToUser(db, {
        userId: session.userId,
        claims,
        ipAddress,
      });

      const dest = sanitizeRedirectPath(savedState.nextPath, "/dashboard");
      const sep = dest.includes("?") ? "&" : "?";
      return redirectWithClearedOAuthCookies(`${dest}${sep}linked=google`, true);
    }

    const { userId } = await resolveGoogleBuyerLogin(db, { claims, ipAddress });
    await createServerSession(userId);
    const dest = sanitizeRedirectPath(savedState.nextPath, "/dashboard");
    return redirectWithClearedOAuthCookies(dest, true);
  } catch (err) {
    if (err instanceof GoogleAuthError) {
      const codeMap: Record<GoogleAuthError["code"], string> = {
        GOOGLE_NOT_CONFIGURED: "google_not_configured",
        INVALID_STATE: "google_state_invalid",
        INVALID_ID_TOKEN: "google_token_invalid",
        UNVERIFIED_EMAIL: "unverified_google_email",
        ROLE_REQUIRES_OTP: "role_requires_otp",
        ACCOUNT_EXISTS_REAUTH_REQUIRED: "account_exists_link",
        IDENTITY_CONFLICT: "identity_conflict",
        REAUTH_REQUIRED: "reauth_required",
        ACCOUNT_DELETED: "account_deleted",
      };
      const target = savedState.intent === "link" ? "/dashboard" : "/login";
      return redirectWithClearedOAuthCookies(
        `${target}?error=${codeMap[err.code] ?? "google_failed"}`,
        true
      );
    }
    if (err instanceof OAuth2RequestError) {
      return redirectWithClearedOAuthCookies("/login?error=google_exchange_failed", true);
    }
    return redirectWithClearedOAuthCookies("/login?error=google_failed", true);
  }
}
