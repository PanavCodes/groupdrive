import crypto from "node:crypto";
import { and, eq, gte, isNull, sql } from "drizzle-orm";
import { schema, type AppDb } from "@/lib/db/client";
import {
  encryptPhone,
  hashDeterministicToken,
  hashPhoneForLookup,
  toPublicDisplayName,
} from "@/lib/privacy/crypto";
import { recordConsent } from "@/lib/privacy/reveal";
import { getEnv } from "@/lib/validators/env";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";
import { OtpAuthError, verifyPhoneChallengeCode, verifyTurnstileIfConfigured } from "./otp";
import {
  checkBreachedPassword,
  hashPassword,
  runDummyPasswordCheck,
  verifyPassword,
} from "./password";
import { revokeAllUserSessions } from "./session";

const EMAIL_VERIFY_TTL_MS = 30 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 15 * 60 * 1000;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILED_LOGIN_PER_IDENTIFIER = 8;
const MAX_FAILED_LOGIN_PER_IP = 20;
const MAX_REGISTRATIONS_PER_IP_HOUR = 6;
const MAX_RESET_REQUESTS_PER_IP_15M = 6;

export class CredentialAuthError extends Error {
  readonly code:
    | "TURNSTILE_FAILED"
    | "BREACHED_PASSWORD"
    | "RATE_LIMITED"
    | "ACCOUNT_CONFLICT"
    | "INVALID_CREDENTIALS"
    | "EMAIL_UNVERIFIED"
    | "INVALID_TOKEN"
    | "ACCOUNT_DELETED"
    | "REAUTH_REQUIRED"
    | "ROLE_REQUIRES_OTP"
    | "PHONE_ALREADY_LINKED";

  constructor(code: CredentialAuthError["code"], message: string) {
    super(message);
    this.name = "CredentialAuthError";
    this.code = code;
  }
}

function hashAuthToken(rawToken: string): string {
  const env = getEnv();
  return crypto.createHmac("sha256", env.SESSION_SECRET).update(`tok:${rawToken}`).digest("hex");
}

function hashIdentifier(value: string): string {
  const env = getEnv();
  return crypto.createHmac("sha256", env.PHONE_HMAC_KEY).update(`id:${value}`).digest("hex");
}

async function enforceAttemptCap(
  db: AppDb,
  params: {
    action: "password_login" | "password_register" | "password_reset" | "email_verify" | "link_phone";
    identifierHash: string;
    ipHash: string;
    windowMs: number;
    maxPerIp: number;
    maxPerIdentifier?: number;
    failuresOnly?: boolean;
  }
): Promise<void> {
  const since = new Date(Date.now() - params.windowMs);

  const ipRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.authAttempts)
    .where(
      and(
        eq(schema.authAttempts.action, params.action),
        eq(schema.authAttempts.ipHash, params.ipHash),
        gte(schema.authAttempts.createdAt, since),
        params.failuresOnly ? eq(schema.authAttempts.success, false) : sql`true`
      )
    );
  if ((ipRows[0]?.count ?? 0) >= params.maxPerIp) {
    throw new CredentialAuthError(
      "RATE_LIMITED",
      "Too many attempts from this network. Please wait before trying again."
    );
  }

  if (params.maxPerIdentifier !== undefined) {
    const idRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.authAttempts)
      .where(
        and(
          eq(schema.authAttempts.action, params.action),
          eq(schema.authAttempts.identifierHash, params.identifierHash),
          gte(schema.authAttempts.createdAt, since),
          params.failuresOnly ? eq(schema.authAttempts.success, false) : sql`true`
        )
      );
    if ((idRows[0]?.count ?? 0) >= params.maxPerIdentifier) {
      throw new CredentialAuthError(
        "RATE_LIMITED",
        "Too many failed attempts. Please wait 15 minutes or reset your password."
      );
    }
  }
}

async function logAttempt(
  db: AppDb,
  params: {
    action: "password_login" | "password_register" | "password_reset" | "email_verify" | "link_phone";
    identifierHash: string;
    ipHash: string;
    success: boolean;
  }
): Promise<void> {
  await db.insert(schema.authAttempts).values(params);
}

export async function registerWithEmailPassword(
  db: AppDb,
  params: {
    fullName: string;
    email: string;
    password: string;
    citySlug: "mumbai";
    ipAddress: string;
    turnstileToken?: string;
    breachCheckFn?: typeof checkBreachedPassword;
  }
): Promise<{ ok: true; devSandboxVerifyToken?: string }> {
  const turnstileOk = await verifyTurnstileIfConfigured(params.turnstileToken);
  if (!turnstileOk) {
    throw new CredentialAuthError("TURNSTILE_FAILED", "Bot verification failed. Please retry.");
  }

  const emailLower = params.email.trim().toLowerCase();
  const ipHash = hashDeterministicToken(params.ipAddress);
  const identifierHash = hashIdentifier(`email:${emailLower}`);

  await enforceAttemptCap(db, {
    action: "password_register",
    identifierHash,
    ipHash,
    windowMs: 3_600_000,
    maxPerIp: MAX_REGISTRATIONS_PER_IP_HOUR,
  });

  const breachChecker = params.breachCheckFn ?? checkBreachedPassword;
  const breach = await breachChecker(params.password);
  if (breach.breached) {
    throw new CredentialAuthError(
      "BREACHED_PASSWORD",
      "This password appears in public data breaches. Choose a stronger unique passphrase."
    );
  }

  const existing = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${emailLower}`)
    .limit(1);

  if (existing[0]) {
    await logAttempt(db, { action: "password_register", identifierHash, ipHash, success: false });
    throw new CredentialAuthError(
      "ACCOUNT_CONFLICT",
      "Unable to register with those details. Try signing in or resetting your password."
    );
  }

  const [city] = await db
    .select({ id: schema.cities.id, name: schema.cities.name })
    .from(schema.cities)
    .where(eq(schema.cities.slug, params.citySlug ?? LAUNCH_MARKET_CITY_SLUG))
    .limit(1);
  if (!city) {
    throw new Error(`Missing city record for ${params.citySlug}`);
  }

  const passwordHash = await hashPassword(params.password);
  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashAuthToken(rawToken);
  const now = new Date();

  await db.transaction(async (tx) => {
    const badgeNum = crypto.randomInt(5000, 9999);
    const [createdUser] = await tx
      .insert(schema.users)
      .values({
        phoneEncrypted: null,
        phoneHmac: null,
        email: emailLower,
        emailVerified: false,
        publicHandle: `Buyer #${badgeNum} · ${city.name}`,
        role: "buyer",
        fullName: params.fullName.trim(),
        publicDisplayName: toPublicDisplayName(params.fullName),
        cityId: city.id,
        consentAt: now,
      })
      .returning({ id: schema.users.id });

    if (!createdUser) {
      throw new Error("Failed to insert email user");
    }

    await tx.insert(schema.authCredentials).values({
      userId: createdUser.id,
      passwordHash,
      updatedAt: now,
    });

    await tx.insert(schema.authIdentities).values({
      userId: createdUser.id,
      provider: "email_password",
      subject: emailLower,
      email: emailLower,
      verifiedAt: null,
    });

    await tx.insert(schema.authTokens).values({
      userId: createdUser.id,
      purpose: "email_verify",
      tokenHash,
      expiresAt: new Date(now.getTime() + EMAIL_VERIFY_TTL_MS),
      ipHash,
    });

    await tx.insert(schema.notificationPreferences).values({
      userId: createdUser.id,
      whatsappOptIn: false,
      smsOptIn: false,
      emailOptIn: true,
    });

    await recordConsent(tx as unknown as AppDb, {
      userId: createdUser.id,
      purpose: "dpdp_signup",
      granted: true,
      ipHash,
    });
  });

  await logAttempt(db, { action: "password_register", identifierHash, ipHash, success: true });
  const env = getEnv();
  console.info(`[auth:email] queued verification link via ${env.EMAIL_PROVIDER}`);

  if (env.ALLOW_DEV_OTP_BYPASS && env.NODE_ENV !== "production") {
    return { ok: true, devSandboxVerifyToken: rawToken };
  }
  return { ok: true };
}

export async function verifyEmailWithToken(
  db: AppDb,
  params: { token: string; ipAddress: string }
): Promise<{ userId: string }> {
  const ipHash = hashDeterministicToken(params.ipAddress);
  const tokenHash = hashAuthToken(params.token.trim());
  const identifierHash = hashIdentifier(`verify:${tokenHash.slice(0, 16)}`);

  await enforceAttemptCap(db, {
    action: "email_verify",
    identifierHash,
    ipHash,
    windowMs: LOGIN_WINDOW_MS,
    maxPerIp: 20,
  });

  const now = new Date();
  const rows = await db
    .select({
      id: schema.authTokens.id,
      userId: schema.authTokens.userId,
      expiresAt: schema.authTokens.expiresAt,
      consumedAt: schema.authTokens.consumedAt,
      role: schema.users.role,
      deletedAt: schema.users.deletedAt,
    })
    .from(schema.authTokens)
    .innerJoin(schema.users, eq(schema.users.id, schema.authTokens.userId))
    .where(and(eq(schema.authTokens.tokenHash, tokenHash), eq(schema.authTokens.purpose, "email_verify")))
    .limit(1);

  const rec = rows[0];
  if (!rec || rec.consumedAt || rec.expiresAt.getTime() < now.getTime() || rec.deletedAt) {
    await logAttempt(db, { action: "email_verify", identifierHash, ipHash, success: false });
    throw new CredentialAuthError("INVALID_TOKEN", "Verification link is invalid or has expired.");
  }

  await db.transaction(async (tx) => {
    const consumed = await tx
      .update(schema.authTokens)
      .set({ consumedAt: now })
      .where(and(eq(schema.authTokens.id, rec.id), isNull(schema.authTokens.consumedAt)))
      .returning({ id: schema.authTokens.id });
    if (!consumed[0]) {
      throw new CredentialAuthError("INVALID_TOKEN", "Verification link was already used.");
    }

    await tx
      .update(schema.users)
      .set({ emailVerified: true })
      .where(eq(schema.users.id, rec.userId));

    await tx
      .update(schema.authIdentities)
      .set({ verifiedAt: now })
      .where(
        and(
          eq(schema.authIdentities.userId, rec.userId),
          eq(schema.authIdentities.provider, "email_password")
        )
      );
  });

  await logAttempt(db, { action: "email_verify", identifierHash, ipHash, success: true });
  return { userId: rec.userId };
}

export async function loginWithPassword(
  db: AppDb,
  params: {
    identifier: string;
    password: string;
    ipAddress: string;
    turnstileToken?: string;
  }
): Promise<{ userId: string }> {
  const turnstileOk = await verifyTurnstileIfConfigured(params.turnstileToken);
  if (!turnstileOk) {
    throw new CredentialAuthError("TURNSTILE_FAILED", "Bot verification failed. Please retry.");
  }

  const rawId = params.identifier.trim();
  const isEmailInput = rawId.includes("@");
  let normalizedLookupKey = rawId.toLowerCase();
  let phoneHmac: string | null = null;

  if (!isEmailInput) {
    try {
      const { normalizeIndianPhone } = await import("@/lib/privacy/crypto");
      const canonical = normalizeIndianPhone(rawId);
      phoneHmac = hashPhoneForLookup(canonical);
      normalizedLookupKey = phoneHmac;
    } catch {
      normalizedLookupKey = `invalid:${rawId}`;
    }
  }

  const ipHash = hashDeterministicToken(params.ipAddress);
  const identifierHash = hashIdentifier(`pwd:${normalizedLookupKey}`);

  await enforceAttemptCap(db, {
    action: "password_login",
    identifierHash,
    ipHash,
    windowMs: LOGIN_WINDOW_MS,
    maxPerIp: MAX_FAILED_LOGIN_PER_IP,
    maxPerIdentifier: MAX_FAILED_LOGIN_PER_IDENTIFIER,
    failuresOnly: true,
  });

  const userRows = isEmailInput
    ? await db
        .select({
          id: schema.users.id,
          role: schema.users.role,
          emailVerified: schema.users.emailVerified,
          deletedAt: schema.users.deletedAt,
          passwordHash: schema.authCredentials.passwordHash,
        })
        .from(schema.users)
        .leftJoin(schema.authCredentials, eq(schema.authCredentials.userId, schema.users.id))
        .where(sql`lower(${schema.users.email}) = ${normalizedLookupKey}`)
        .limit(1)
    : phoneHmac
      ? await db
          .select({
            id: schema.users.id,
            role: schema.users.role,
            emailVerified: schema.users.emailVerified,
            deletedAt: schema.users.deletedAt,
            passwordHash: schema.authCredentials.passwordHash,
          })
          .from(schema.users)
          .leftJoin(schema.authCredentials, eq(schema.authCredentials.userId, schema.users.id))
          .where(eq(schema.users.phoneHmac, phoneHmac))
          .limit(1)
      : [];

  const candidate = userRows[0];
  if (!candidate || !candidate.passwordHash) {
    await runDummyPasswordCheck();
    await logAttempt(db, { action: "password_login", identifierHash, ipHash, success: false });
    throw new CredentialAuthError("INVALID_CREDENTIALS", "Invalid email/phone or password.");
  }

  const passwordValid = await verifyPassword(params.password, candidate.passwordHash);
  if (!passwordValid || candidate.role !== "buyer") {
    // Non-buyer (dealer/admin) accounts require +91 OTP + TOTP and return uniform generic invalid message
    await logAttempt(db, { action: "password_login", identifierHash, ipHash, success: false });
    throw new CredentialAuthError("INVALID_CREDENTIALS", "Invalid email/phone or password.");
  }

  if (candidate.deletedAt) {
    throw new CredentialAuthError(
      "ACCOUNT_DELETED",
      "This account has been deactivated under a deletion request."
    );
  }

  if (isEmailInput && !candidate.emailVerified) {
    throw new CredentialAuthError(
      "EMAIL_UNVERIFIED",
      "Verify your email address first using the confirmation link sent on signup."
    );
  }

  await logAttempt(db, { action: "password_login", identifierHash, ipHash, success: true });
  return { userId: candidate.id };
}

export async function requestPasswordReset(
  db: AppDb,
  params: { email: string; ipAddress: string; turnstileToken?: string }
): Promise<{ ok: true; message: string; devSandboxResetToken?: string }> {
  const turnstileOk = await verifyTurnstileIfConfigured(params.turnstileToken);
  if (!turnstileOk) {
    throw new CredentialAuthError("TURNSTILE_FAILED", "Bot verification failed. Please retry.");
  }

  const emailLower = params.email.trim().toLowerCase();
  const ipHash = hashDeterministicToken(params.ipAddress);
  const identifierHash = hashIdentifier(`reset:${emailLower}`);

  await enforceAttemptCap(db, {
    action: "password_reset",
    identifierHash,
    ipHash,
    windowMs: LOGIN_WINDOW_MS,
    maxPerIp: MAX_RESET_REQUESTS_PER_IP_15M,
    maxPerIdentifier: 4,
  });
  await logAttempt(db, { action: "password_reset", identifierHash, ipHash, success: true });

  const [user] = await db
    .select({ id: schema.users.id, role: schema.users.role, deletedAt: schema.users.deletedAt })
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${emailLower}`)
    .limit(1);

  const genericMessage =
    "If a buyer account exists for that email address, a password reset link has been sent.";

  if (!user || user.role !== "buyer" || user.deletedAt) {
    return { ok: true, message: genericMessage };
  }

  const rawToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashAuthToken(rawToken);
  const now = new Date();

  await db.insert(schema.authTokens).values({
    userId: user.id,
    purpose: "password_reset",
    tokenHash,
    expiresAt: new Date(now.getTime() + PASSWORD_RESET_TTL_MS),
    ipHash,
  });

  const env = getEnv();
  console.info(`[auth:reset] queued password reset link via ${env.EMAIL_PROVIDER}`);

  if (env.ALLOW_DEV_OTP_BYPASS && env.NODE_ENV !== "production") {
    return { ok: true, message: genericMessage, devSandboxResetToken: rawToken };
  }
  return { ok: true, message: genericMessage };
}

export async function resetPasswordWithToken(
  db: AppDb,
  params: {
    token: string;
    newPassword: string;
    ipAddress: string;
    breachCheckFn?: typeof checkBreachedPassword;
  }
): Promise<void> {
  const breach = await (params.breachCheckFn ?? checkBreachedPassword)(params.newPassword);
  if (breach.breached) {
    throw new CredentialAuthError(
      "BREACHED_PASSWORD",
      "This password appears in known breaches. Choose a stronger unique password."
    );
  }

  const ipHash = hashDeterministicToken(params.ipAddress);
  const tokenHash = hashAuthToken(params.token.trim());
  const now = new Date();

  const rows = await db
    .select({
      tokenId: schema.authTokens.id,
      userId: schema.authTokens.userId,
      expiresAt: schema.authTokens.expiresAt,
      consumedAt: schema.authTokens.consumedAt,
      role: schema.users.role,
      deletedAt: schema.users.deletedAt,
      email: schema.users.email,
    })
    .from(schema.authTokens)
    .innerJoin(schema.users, eq(schema.users.id, schema.authTokens.userId))
    .where(and(eq(schema.authTokens.tokenHash, tokenHash), eq(schema.authTokens.purpose, "password_reset")))
    .limit(1);

  const rec = rows[0];
  if (
    !rec ||
    rec.consumedAt ||
    rec.expiresAt.getTime() < now.getTime() ||
    rec.deletedAt ||
    rec.role !== "buyer"
  ) {
    throw new CredentialAuthError("INVALID_TOKEN", "Password reset link is invalid or expired.");
  }

  const newHash = await hashPassword(params.newPassword);

  await db.transaction(async (tx) => {
    const consumed = await tx
      .update(schema.authTokens)
      .set({ consumedAt: now })
      .where(and(eq(schema.authTokens.id, rec.tokenId), isNull(schema.authTokens.consumedAt)))
      .returning({ id: schema.authTokens.id });
    if (!consumed[0]) {
      throw new CredentialAuthError("INVALID_TOKEN", "Password reset token was already used.");
    }

    await tx
      .insert(schema.authCredentials)
      .values({ userId: rec.userId, passwordHash: newHash, updatedAt: now })
      .onConflictDoUpdate({
        target: schema.authCredentials.userId,
        set: { passwordHash: newHash, updatedAt: now },
      });

    await tx
      .update(schema.users)
      .set({ emailVerified: true })
      .where(eq(schema.users.id, rec.userId));

    // Mandatory session revocation on password reset
    await revokeAllUserSessions(tx as unknown as AppDb, rec.userId);

    await tx.insert(schema.auditLog).values({
      actorId: rec.userId,
      action: "password_reset_completed",
      entity: "user",
      entityId: rec.userId,
      diff: { ipHash },
    });
  });
}

export async function setOrChangeBuyerPassword(
  db: AppDb,
  params: {
    userId: string;
    currentPassword?: string;
    newPassword: string;
    currentSessionTokenHash?: string;
    breachCheckFn?: typeof checkBreachedPassword;
  }
): Promise<void> {
  const [user] = await db
    .select({
      id: schema.users.id,
      role: schema.users.role,
      deletedAt: schema.users.deletedAt,
      passwordHash: schema.authCredentials.passwordHash,
    })
    .from(schema.users)
    .leftJoin(schema.authCredentials, eq(schema.authCredentials.userId, schema.users.id))
    .where(eq(schema.users.id, params.userId))
    .limit(1);

  if (!user || user.deletedAt) {
    throw new CredentialAuthError("INVALID_CREDENTIALS", "Account unavailable.");
  }
  if (user.role !== "buyer") {
    throw new CredentialAuthError(
      "ROLE_REQUIRES_OTP",
      "Dealer and ops admin accounts authenticate strictly with +91 OTP and TOTP."
    );
  }

  if (user.passwordHash) {
    if (!params.currentPassword) {
      throw new CredentialAuthError("REAUTH_REQUIRED", "Enter your current password to change it.");
    }
    const ok = await verifyPassword(params.currentPassword, user.passwordHash);
    if (!ok) {
      throw new CredentialAuthError("INVALID_CREDENTIALS", "Current password did not match.");
    }
  }

  const breach = await (params.breachCheckFn ?? checkBreachedPassword)(params.newPassword);
  if (breach.breached) {
    throw new CredentialAuthError(
      "BREACHED_PASSWORD",
      "This password appears in known breaches. Choose a stronger unique password."
    );
  }

  const nextHash = await hashPassword(params.newPassword);
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .insert(schema.authCredentials)
      .values({ userId: user.id, passwordHash: nextHash, updatedAt: now })
      .onConflictDoUpdate({
        target: schema.authCredentials.userId,
        set: { passwordHash: nextHash, updatedAt: now },
      });

    // Revoke all other active sessions on password change
    await revokeAllUserSessions(
      tx as unknown as AppDb,
      user.id,
      params.currentSessionTokenHash
    );

    await tx.insert(schema.auditLog).values({
      actorId: user.id,
      action: "password_changed_sessions_revoked",
      entity: "user",
      entityId: user.id,
      diff: { updated: true },
    });
  });
}

export async function linkVerifiedPhoneToUser(
  db: AppDb,
  params: {
    userId: string;
    phoneInput: string;
    code: string;
    ipAddress: string;
  }
): Promise<{ maskedPhone: string }> {
  let verified: Awaited<ReturnType<typeof verifyPhoneChallengeCode>>;
  try {
    verified = await verifyPhoneChallengeCode(db, {
      phoneInput: params.phoneInput,
      code: params.code,
    });
  } catch (err) {
    if (err instanceof OtpAuthError) {
      throw new CredentialAuthError(
        err.code === "RATE_LIMITED" ? "RATE_LIMITED" : "INVALID_CREDENTIALS",
        err.message
      );
    }
    throw err;
  }

  const now = new Date();
  const ipHash = hashDeterministicToken(params.ipAddress);

  const conflictRows = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.phoneHmac, verified.phoneHmac))
    .limit(1);

  if (conflictRows[0] && conflictRows[0].id !== params.userId) {
    throw new CredentialAuthError(
      "PHONE_ALREADY_LINKED",
      "This +91 mobile number is already linked to an existing GroupDrive account. Sign in with +91 OTP instead."
    );
  }

  await db.transaction(async (tx) => {
    const consumed = await tx
      .update(schema.otpChallenges)
      .set({ consumedAt: now })
      .where(
        and(eq(schema.otpChallenges.id, verified.challengeId), isNull(schema.otpChallenges.consumedAt))
      )
      .returning({ id: schema.otpChallenges.id });
    if (!consumed[0]) {
      throw new CredentialAuthError("INVALID_TOKEN", "OTP was already used. Request a fresh code.");
    }

    await tx
      .update(schema.users)
      .set({
        phoneEncrypted: encryptPhone(verified.canonical),
        phoneHmac: verified.phoneHmac,
      })
      .where(eq(schema.users.id, params.userId));

    await tx
      .insert(schema.notificationPreferences)
      .values({
        userId: params.userId,
        whatsappOptIn: true,
        smsOptIn: true,
        emailOptIn: true,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: schema.notificationPreferences.userId,
        set: { smsOptIn: true, updatedAt: now },
      });

    await recordConsent(tx as unknown as AppDb, {
      userId: params.userId,
      purpose: "phone_link_otp",
      granted: true,
      ipHash,
    });

    await tx.insert(schema.auditLog).values({
      actorId: params.userId,
      action: "phone_verified_and_linked",
      entity: "user",
      entityId: params.userId,
      diff: { ipHash },
    });
  });

  return { maskedPhone: `+91••••••${verified.canonical.slice(-4)}` };
}

export async function getAccountSecuritySummary(db: AppDb, userId: string) {
  const [user] = await db
    .select({
      email: schema.users.email,
      emailVerified: schema.users.emailVerified,
      hasVerifiedPhone: sql<boolean>`${schema.users.phoneEncrypted} IS NOT NULL`,
      role: schema.users.role,
    })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);

  const [credRow] = await db
    .select({ exists: sql<boolean>`true` })
    .from(schema.authCredentials)
    .where(eq(schema.authCredentials.userId, userId))
    .limit(1);

  const identityRows = await db
    .select({
      provider: schema.authIdentities.provider,
      email: schema.authIdentities.email,
      verifiedAt: schema.authIdentities.verifiedAt,
    })
    .from(schema.authIdentities)
    .where(eq(schema.authIdentities.userId, userId));

  return {
    role: user?.role ?? "buyer",
    email: user?.email ?? null,
    emailVerified: user?.emailVerified ?? false,
    hasVerifiedPhone: Boolean(user?.hasVerifiedPhone),
    hasPassword: Boolean(credRow?.exists),
    providers: identityRows.map((i) => i.provider),
  };
}

export async function resendEmailVerification(
  db: AppDb,
  params: { email: string; ipAddress: string; turnstileToken?: string }
): Promise<{ ok: true; message: string; devSandboxVerifyToken?: string }> {
  const turnstileOk = await verifyTurnstileIfConfigured(params.turnstileToken);
  if (!turnstileOk) {
    throw new CredentialAuthError("TURNSTILE_FAILED", "Bot verification failed. Please retry.");
  }

  const emailLower = params.email.trim().toLowerCase();
  const ipHash = hashDeterministicToken(params.ipAddress);
  const identifierHash = hashIdentifier(`verify_resend:${emailLower}`);

  await enforceAttemptCap(db, {
    action: "email_verify",
    identifierHash,
    ipHash,
    windowMs: LOGIN_WINDOW_MS,
    maxPerIp: 12,
    maxPerIdentifier: 4,
  });

  const now = new Date();
  const [user] = await db
    .select({
      id: schema.users.id,
      role: schema.users.role,
      deletedAt: schema.users.deletedAt,
      emailVerified: schema.users.emailVerified,
    })
    .from(schema.users)
    .where(sql`lower(${schema.users.email}) = ${emailLower}`)
    .limit(1);

  let rawToken: string | undefined;
  if (user && !user.deletedAt && user.role === "buyer" && !user.emailVerified) {
    rawToken = crypto.randomBytes(32).toString("base64url");
    const tokenHash = hashAuthToken(rawToken);
    await db.transaction(async (tx) => {
      await tx
        .update(schema.authTokens)
        .set({ consumedAt: now })
        .where(
          and(
            eq(schema.authTokens.userId, user.id),
            eq(schema.authTokens.purpose, "email_verify"),
            isNull(schema.authTokens.consumedAt)
          )
        );
      await tx.insert(schema.authTokens).values({
        userId: user.id,
        purpose: "email_verify",
        tokenHash,
        expiresAt: new Date(now.getTime() + EMAIL_VERIFY_TTL_MS),
        ipHash,
      });
    });
  }

  await logAttempt(db, { action: "email_verify", identifierHash, ipHash, success: true });

  const env = getEnv();
  const baseMessage =
    "If an unverified buyer account matches that email, a fresh verification link is ready.";
  if (rawToken && env.ALLOW_DEV_OTP_BYPASS && env.NODE_ENV !== "production") {
    return { ok: true, message: baseMessage, devSandboxVerifyToken: rawToken };
  }
  return { ok: true, message: baseMessage };
}

export async function verifyBuyerReauth(
  db: AppDb,
  params: {
    userId: string;
    method: "password" | "otp";
    currentPassword?: string;
    phoneInput?: string;
    code?: string;
    ipAddress: string;
  }
): Promise<void> {
  const [user] = await db
    .select({
      id: schema.users.id,
      role: schema.users.role,
      deletedAt: schema.users.deletedAt,
      phoneHmac: schema.users.phoneHmac,
      passwordHash: schema.authCredentials.passwordHash,
    })
    .from(schema.users)
    .leftJoin(schema.authCredentials, eq(schema.authCredentials.userId, schema.users.id))
    .where(eq(schema.users.id, params.userId))
    .limit(1);

  if (!user || user.deletedAt) {
    throw new CredentialAuthError("ACCOUNT_DELETED", "Account unavailable.");
  }
  if (user.role !== "buyer") {
    throw new CredentialAuthError(
      "ROLE_REQUIRES_OTP",
      "Dealer and ops admin accounts cannot link Google Sign-In."
    );
  }

  const ipHash = hashDeterministicToken(params.ipAddress);

  if (params.method === "password") {
    if (!user.passwordHash || !params.currentPassword) {
      throw new CredentialAuthError("REAUTH_REQUIRED", "Enter your current password to continue.");
    }
    const ok = await verifyPassword(params.currentPassword, user.passwordHash);
    if (!ok) {
      throw new CredentialAuthError("INVALID_CREDENTIALS", "Current password did not match.");
    }
  } else {
    if (!user.phoneHmac || !params.phoneInput || !params.code) {
      throw new CredentialAuthError("REAUTH_REQUIRED", "Verify your linked +91 mobile OTP to continue.");
    }
    let verified: Awaited<ReturnType<typeof verifyPhoneChallengeCode>>;
    try {
      verified = await verifyPhoneChallengeCode(db, {
        phoneInput: params.phoneInput,
        code: params.code,
      });
    } catch (err) {
      if (err instanceof OtpAuthError) {
        throw new CredentialAuthError(
          err.code === "RATE_LIMITED" ? "RATE_LIMITED" : "INVALID_CREDENTIALS",
          err.message
        );
      }
      throw err;
    }
    if (verified.phoneHmac !== user.phoneHmac) {
      throw new CredentialAuthError(
        "INVALID_CREDENTIALS",
        "Use the +91 mobile number currently linked to this account."
      );
    }
    const now = new Date();
    const consumed = await db
      .update(schema.otpChallenges)
      .set({ consumedAt: now })
      .where(
        and(eq(schema.otpChallenges.id, verified.challengeId), isNull(schema.otpChallenges.consumedAt))
      )
      .returning({ id: schema.otpChallenges.id });
    if (!consumed[0]) {
      throw new CredentialAuthError("INVALID_TOKEN", "OTP was already used. Request a fresh code.");
    }
  }

  await db.insert(schema.auditLog).values({
    actorId: user.id,
    action: "reauth_verified_for_link",
    entity: "user",
    entityId: user.id,
    diff: { method: params.method, ipHash },
  });
}
