import { NextResponse, type NextRequest } from "next/server";
import {
  createGoogleAuthorizationRequest,
  isGoogleOAuthConfigured,
  OAUTH_STATE_COOKIE,
  REAUTH_PROOF_COOKIE,
  verifyReauthProofCookie,
} from "@/lib/auth/google";
import { sanitizeRedirectPath } from "@/lib/auth/http";
import { isProdCookie } from "@/lib/auth/http-errors";
import { getVerifiedSession } from "@/lib/auth/session";
import { getEnv } from "@/lib/validators/env";

function siteUrl(pathWithQuery: string): URL {
  return new URL(pathWithQuery, getEnv().NEXT_PUBLIC_SITE_URL);
}

export async function GET(req: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(siteUrl("/login?error=google_not_configured"));
  }

  const search = req.nextUrl.searchParams;
  const intent = search.get("intent") === "link" ? "link" : "login";
  const nextPath = sanitizeRedirectPath(
    search.get("next") ?? undefined,
    intent === "link" ? "/dashboard" : "/dashboard"
  );

  let linkUserId: string | undefined;
  if (intent === "link") {
    const session = await getVerifiedSession();
    if (!session || session.role !== "buyer") {
      return NextResponse.redirect(siteUrl("/login?error=sign_in_required"));
    }

    const proofCookie = req.cookies.get(REAUTH_PROOF_COOKIE)?.value;
    if (!verifyReauthProofCookie(proofCookie, session.userId)) {
      return NextResponse.redirect(siteUrl("/dashboard?error=reauth_required"));
    }
    linkUserId = session.userId;
  }

  const { authorizationUrl, signedStateCookie } = createGoogleAuthorizationRequest({
    intent,
    linkUserId,
    nextPath,
  });

  const res = NextResponse.redirect(authorizationUrl.toString());
  res.cookies.set(OAUTH_STATE_COOKIE, signedStateCookie, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProdCookie(),
    path: "/",
    maxAge: 600,
  });
  return res;
}
