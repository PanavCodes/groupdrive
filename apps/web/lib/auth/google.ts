import crypto from "node:crypto";
import { Google, generateCodeVerifier, generateState } from "arctic";
import { and, eq, sql } from "drizzle-orm";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import { schema, type AppDb } from "@/lib/db/client";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";
import { hashDeterministicToken, toPublicDisplayName } from "@/lib/privacy/crypto";
import { recordConsent } from "@/lib/privacy/reveal";
import { getEnv } from "@/lib/validators/env";

const GOOGLE_JWKS_URL = new URL("https://www.googleapis.com/oauth2/v3/certs");
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

export const OAUTH_STATE_COOKIE = "convoy_google_oauth";
export const REAUTH_PROOF_COOKIE = "convoy_reauth_proof";

const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const REAUTH_PROOF_TTL_MS = 5 * 60 * 1000;

let cachedRemoteJwks: JWTVerifyGetKey | null = null;
function getRemoteGoogleJwks(): JWTVerifyGetKey {
  if (!cachedRemoteJwks) {
    cachedRemoteJwks = createRemoteJWKSet(GOOGLE_JWKS_URL);
  }
  return cachedRemoteJwks;
}

export class GoogleAuthError extends Error {
  readonly code:
    | "GOOGLE_NOT_CONFIGURED"
    | "INVALID_STATE"
    | "INVALID_ID_TOKEN"
    | "UNVERIFIED_EMAIL"
    | "ROLE_REQUIRES_OTP"
    | "ACCOUNT_EXISTS_REAUTH_REQUIRED"
    | "IDENTITY_CONFLICT"
    | "REAUTH_REQUIRED"
    | "ACCOUNT_DELETED";

  constructor(code: GoogleAuthError["code"], message: string) {
    super(message);
    this.name = "GoogleAuthError";
    this.code = code;
  }
}

export interface VerifiedGoogleClaims {
  subject: string;
  email: string;
  emailVerified: true;
  fullName: string;
}

export interface GoogleOAuthStatePayload {
  state: string;
  codeVerifier: string;
  nonce: string;
  intent: "login" | "link";
  linkUserId?: string;
  nextPath: string;
  exp: number;
}

function signCookiePayload(domain: string, payload: object): string {
  const env = getEnv();
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", env.SESSION_SECRET)
    .update(`${domain}:${body}`)
    .digest("base64url");
  return `${body}.${sig}`;
}

function verifyCookiePayload<T>(domain: string, rawCookie: string | undefined): T | null {
  if (!rawCookie) return null;
  const parts = rawCookie.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const env = getEnv();
  const expected = crypto
    .createHmac("sha256", env.SESSION_SECRET)
    .update(`${domain}:${body}`)
    .digest();

  let actual: Buffer;
  try {
    actual = Buffer.from(sig, "base64url");
  } catch {
    return null;
  }
  if (actual.length !== expected.length || !crypto.timingSafeEqual(actual, expected)) {
    return null;
  }

  try {
    return JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function isGoogleOAuthConfigured(): boolean {
  const env = getEnv();
  return Boolean(env.GOOGLE_CLIENT_ID?.trim() && env.GOOGLE_CLIENT_SECRET?.trim());
}

export function getGoogleRedirectUri(): string {
  const env = getEnv();
  return new URL("/api/auth/google/callback", env.NEXT_PUBLIC_SITE_URL).toString();
}

export function getGoogleOAuthClient(): Google {
  const env = getEnv();
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new GoogleAuthError(
      "GOOGLE_NOT_CONFIGURED",
      "Google Sign-In is not yet enabled on this environment."
    );
  }
  return new Google(clientId, clientSecret, getGoogleRedirectUri());
}

export function createGoogleAuthorizationRequest(params: {
  intent: "login" | "link";
  linkUserId?: string;
  nextPath: string;
}): {
  authorizationUrl: URL;
  signedStateCookie: string;
} {
  const google = getGoogleOAuthClient();
  const state = generateState();
  const codeVerifier = generateCodeVerifier();
  const nonce = crypto.randomBytes(24).toString("base64url");

  const authorizationUrl = google.createAuthorizationURL(state, codeVerifier, [
    "openid",
    "email",
    "profile",
  ]);
  authorizationUrl.searchParams.set("nonce", nonce);
  authorizationUrl.searchParams.set("prompt", "select_account");

  const payload: GoogleOAuthStatePayload = {
    state,
    codeVerifier,
    nonce,
    intent: params.intent,
    ...(params.linkUserId ? { linkUserId: params.linkUserId } : {}),
    nextPath: params.nextPath,
    exp: Date.now() + OAUTH_STATE_TTL_MS,
  };

  return {
    authorizationUrl,
    signedStateCookie: signCookiePayload("oauth_state", payload),
  };
}

export function readSignedGoogleOAuthState(rawCookie: string | undefined): GoogleOAuthStatePayload | null {
  const parsed = verifyCookiePayload<GoogleOAuthStatePayload>("oauth_state", rawCookie);
  if (!parsed || typeof parsed.exp !== "number" || parsed.exp < Date.now()) {
    return null;
  }
  return parsed;
}

export function issueReauthProofCookie(userId: string): string {
  return signCookiePayload("reauth_link_google", {
    userId,
    purpose: "link_google",
    exp: Date.now() + REAUTH_PROOF_TTL_MS,
  });
}

export function verifyReauthProofCookie(
  rawCookie: string | undefined,
  expectedUserId: string
): boolean {
  const parsed = verifyCookiePayload<{ userId?: string; purpose?: string; exp?: number }>(
    "reauth_link_google",
    rawCookie
  );
  if (!parsed || parsed.purpose !== "link_google") return false;
  if (typeof parsed.exp !== "number" || parsed.exp < Date.now()) return false;
  return parsed.userId === expectedUserId;
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, "utf8");
  const bBuf = Buffer.from(b, "utf8");
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

/**
 * Cryptographically verifies Google's OIDC ID token signature, iss, aud, exp, nonce, and email_verified.
 */
export async function verifyGoogleIdToken(
  idToken: string,
  options: {
    expectedNonce: string;
    clientId?: string;
    jwks?: JWTVerifyGetKey;
  }
): Promise<VerifiedGoogleClaims> {
  const clientId = options.clientId ?? getEnv().GOOGLE_CLIENT_ID?.trim();
  if (!clientId) {
    throw new GoogleAuthError("GOOGLE_NOT_CONFIGURED", "Missing GOOGLE_CLIENT_ID.");
  }

  let payload: Awaited<ReturnType<typeof jwtVerify>>["payload"];
  try {
    const verified = await jwtVerify(idToken, options.jwks ?? getRemoteGoogleJwks(), {
      issuer: GOOGLE_ISSUERS,
      audience: clientId,
      clockTolerance: 30,
    });
    payload = verified.payload;
  } catch {
    throw new GoogleAuthError("INVALID_ID_TOKEN", "Google ID token failed signature or claim checks.");
  }

  if (typeof payload.nonce !== "string" || !timingSafeStringEqual(payload.nonce, options.expectedNonce)) {
    throw new GoogleAuthError("INVALID_ID_TOKEN", "Google ID token nonce mismatch.");
  }

  if (payload.email_verified !== true) {
    throw new GoogleAuthError(
      "UNVERIFIED_EMAIL",
      "Your Google account email must be verified before signing in."
    );
  }

  if (typeof payload.sub !== "string" || payload.sub.trim().length < 4) {
    throw new GoogleAuthError("INVALID_ID_TOKEN", "Google ID token missing subject identifier.");
  }

  if (typeof payload.email !== "string" || !payload.email.includes("@")) {
    throw new GoogleAuthError("INVALID_ID_TOKEN", "Google ID token missing email claim.");
  }

  const rawName = typeof payload.name === "string" ? payload.name.trim() : "";
  const fullName = rawName.length >= 2 ? rawName.slice(0, 80) : "GroupDrive Buyer";

  return {
    subject: payload.sub.trim(),
    email: payload.email.trim().toLowerCase(),
    emailVerified: true,
    fullName,
  };
}

/**
 * Resolves a verified Google ID token to a buyer account strictly via `(provider='google', subject)`.
 * Never auto-merges with an existing phone/password account sharing the same email.
 */
export async function resolveGoogleBuyerLogin(
  db: AppDb,
  params: {
    claims: VerifiedGoogleClaims;
    ipAddress: string;
  }
): Promise<{ userId: string; isNewUser: boolean }> {
  const ipHash = hashDeterministicToken(params.ipAddress);
  const now = new Date();

  const existingIdentity = await db
    .select({
      identityId: schema.authIdentities.id,
      userId: schema.users.id,
      role: schema.users.role,
      deletedAt: schema.users.deletedAt,
      verifiedAt: schema.authIdentities.verifiedAt,
    })
    .from(schema.authIdentities)
    .innerJoin(schema.users, eq(schema.users.id, schema.authIdentities.userId))
    .where(
      and(
        eq(schema.authIdentities.provider, "google"),
        eq(schema.authIdentities.subject, params.claims.subject)
      )
    )
    .limit(1);

  const match = existingIdentity[0];
  if (match) {
    if (match.deletedAt) {
      throw new GoogleAuthError("ACCOUNT_DELETED", "This account has been deactivated.");
    }
    if (match.role !== "buyer") {
      throw new GoogleAuthError(
        "ROLE_REQUIRES_OTP",
        "Dealer and ops admin accounts authenticate strictly with +91 OTP and TOTP."
      );
    }

    await db
      .update(schema.authIdentities)
      .set({ email: params.claims.email, verifiedAt: match.verifiedAt ?? now })
      .where(eq(schema.authIdentities.id, match.identityId));

    await db.insert(schema.auditLog).values({
      actorId: match.userId,
      action: "google_login",
      entity: "user",
      entityId: match.userId,
      diff: { ipHash },
    });

    return { userId: match.userId, isNewUser: false };
  }

  // Strictly forbid silent email auto-merge to prevent pre-hijacking / account takeover.
  const collision = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${params.claims.email}`)
    .limit(1);

  if (collision[0]) {
    throw new GoogleAuthError(
      "ACCOUNT_EXISTS_REAUTH_REQUIRED",
      "An account already exists with that email. Sign in with your existing method first, then connect Google after re-authentication."
    );
  }

  const [city] = await db
    .select({ id: schema.cities.id, name: schema.cities.name })
    .from(schema.cities)
    .where(eq(schema.cities.slug, LAUNCH_MARKET_CITY_SLUG))
    .limit(1);

  if (!city) {
    throw new Error(`Missing launch city ${LAUNCH_MARKET_CITY_SLUG}`);
  }

  const createdUserId = await db.transaction(async (tx) => {
    const badgeNum = crypto.randomInt(5000, 9999);
    const [created] = await tx
      .insert(schema.users)
      .values({
        phoneEncrypted: null,
        phoneHmac: null,
        email: params.claims.email,
        emailVerified: true,
        publicHandle: `Buyer #${badgeNum} · ${city.name}`,
        role: "buyer",
        fullName: params.claims.fullName,
        publicDisplayName: toPublicDisplayName(params.claims.fullName),
        cityId: city.id,
        consentAt: now,
      })
      .returning({ id: schema.users.id });

    if (!created) {
      throw new Error("Failed to provision Google buyer account");
    }

    await tx.insert(schema.authIdentities).values({
      userId: created.id,
      provider: "google",
      subject: params.claims.subject,
      email: params.claims.email,
      verifiedAt: now,
    });

    await tx.insert(schema.notificationPreferences).values({
      userId: created.id,
      whatsappOptIn: false,
      smsOptIn: false,
      emailOptIn: true,
    });

    await recordConsent(tx as unknown as AppDb, {
      userId: created.id,
      purpose: "dpdp_signup",
      granted: true,
      ipHash,
    });

    await tx.insert(schema.auditLog).values({
      actorId: created.id,
      action: "google_signup",
      entity: "user",
      entityId: created.id,
      diff: { ipHash },
    });

    return created.id;
  });

  return { userId: createdUserId, isNewUser: true };
}

/**
 * Attaches a Google identity to an existing buyer ONLY after explicit re-auth proof.
 */
export async function linkGoogleIdentityToUser(
  db: AppDb,
  params: {
    userId: string;
    claims: VerifiedGoogleClaims;
    ipAddress: string;
  }
): Promise<void> {
  const ipHash = hashDeterministicToken(params.ipAddress);
  const now = new Date();

  await db.transaction(async (tx) => {
    const [user] = await tx
      .select({
        id: schema.users.id,
        role: schema.users.role,
        deletedAt: schema.users.deletedAt,
        email: schema.users.email,
        emailVerified: schema.users.emailVerified,
      })
      .from(schema.users)
      .where(eq(schema.users.id, params.userId))
      .limit(1);

    if (!user || user.deletedAt) {
      throw new GoogleAuthError("ACCOUNT_DELETED", "Account unavailable.");
    }
    if (user.role !== "buyer") {
      throw new GoogleAuthError(
        "ROLE_REQUIRES_OTP",
        "Dealer and ops admin accounts cannot link Google Sign-In."
      );
    }

    const [bySubject] = await tx
      .select({ id: schema.authIdentities.id, userId: schema.authIdentities.userId })
      .from(schema.authIdentities)
      .where(
        and(
          eq(schema.authIdentities.provider, "google"),
          eq(schema.authIdentities.subject, params.claims.subject)
        )
      )
      .limit(1);

    if (bySubject && bySubject.userId !== user.id) {
      throw new GoogleAuthError(
        "IDENTITY_CONFLICT",
        "This Google account is already linked to another GroupDrive profile."
      );
    }

    const [existingUserGoogle] = await tx
      .select({ id: schema.authIdentities.id, subject: schema.authIdentities.subject })
      .from(schema.authIdentities)
      .where(
        and(
          eq(schema.authIdentities.userId, user.id),
          eq(schema.authIdentities.provider, "google")
        )
      )
      .limit(1);

    if (existingUserGoogle && existingUserGoogle.subject !== params.claims.subject) {
      throw new GoogleAuthError(
        "IDENTITY_CONFLICT",
        "A different Google account is already linked to this profile."
      );
    }

    if (!existingUserGoogle) {
      await tx.insert(schema.authIdentities).values({
        userId: user.id,
        provider: "google",
        subject: params.claims.subject,
        email: params.claims.email,
        verifiedAt: now,
      });
    }

    if (!user.email) {
      const emailTaken = await tx
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(sql`lower(${schema.users.email}) = ${params.claims.email}`)
        .limit(1);
      if (!emailTaken[0]) {
        await tx
          .update(schema.users)
          .set({ email: params.claims.email, emailVerified: true })
          .where(eq(schema.users.id, user.id));
      }
    } else if (user.email.toLowerCase() === params.claims.email && !user.emailVerified) {
      await tx
        .update(schema.users)
        .set({ emailVerified: true })
        .where(eq(schema.users.id, user.id));
    }

    await tx.insert(schema.auditLog).values({
      actorId: user.id,
      action: "google_identity_linked",
      entity: "user",
      entityId: user.id,
      diff: { ipHash },
    });
  });
}
