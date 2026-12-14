import crypto from "node:crypto";
import { and, desc, eq, gte, isNull, lt, sql } from "drizzle-orm";
import { schema, type AppDb } from "@/lib/db/client";
import {
  encryptPhone,
  hashDeterministicToken,
  hashPhoneForLookup,
  normalizeIndianPhone,
  toPublicDisplayName,
} from "@/lib/privacy/crypto";
import { recordConsent } from "@/lib/privacy/reveal";
import { getEnv } from "@/lib/validators/env";

const OTP_TTL_MS = 5 * 60 * 1000; // FR-001: 5 min expiry
const OTP_RESEND_COOLDOWN_MS = 30 * 1000; // FR-001: 30s resend lock
const OTP_MAX_REQUESTS_PER_HOUR = 5; // FR-001 & SMS pumping guard
const OTP_MAX_REQUESTS_PER_IP_PER_HOUR = 25; // Distributed phone pumping guard
const OTP_MAX_VERIFY_ATTEMPTS = 5; // 5 attempts/challenge

export class OtpAuthError extends Error {
  readonly code:
    | "INVALID_PHONE"
    | "TURNSTILE_FAILED"
    | "COOLDOWN_ACTIVE"
    | "RATE_LIMITED"
    | "OTP_EXPIRED"
    | "OTP_INVALID"
    | "SIGNUP_DETAILS_REQUIRED"
    | "ACCOUNT_DELETED";

  constructor(code: OtpAuthError["code"], message: string) {
    super(message);
    this.name = "OtpAuthError";
    this.code = code;
  }
}

function hashOtpCode(phoneHmac: string, code: string): string {
  const env = getEnv();
  return crypto
    .createHmac("sha256", env.SESSION_SECRET)
    .update(`${phoneHmac}:${code}`)
    .digest("hex");
}

export async function verifyTurnstileIfConfigured(token?: string): Promise<boolean> {
  const env = getEnv();
  if (!env.TURNSTILE_SECRET_KEY) {
    return true;
  }
  if (!token) return false;
  try {
    const resp = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET_KEY, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) return false;
    const data = (await resp.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  }
}

/**
 * Generates and stores an HMAC-hashed 6-digit OTP for +91 Indian mobile numbers.
 * Never logs the raw OTP code or plaintext phone in production.
 */
export async function requestOtpChallenge(
  db: AppDb,
  params: { phoneInput: string; ipAddress: string; turnstileToken?: string }
): Promise<{ maskedPhone: string; devSandboxHint?: string }> {
  const turnstileOk = await verifyTurnstileIfConfigured(params.turnstileToken);
  if (!turnstileOk) {
    throw new OtpAuthError("TURNSTILE_FAILED", "Bot verification failed. Please retry.");
  }

  let canonical: string;
  try {
    canonical = normalizeIndianPhone(params.phoneInput);
  } catch (err) {
    throw new OtpAuthError(
      "INVALID_PHONE",
      err instanceof Error ? err.message : "Invalid +91 mobile number"
    );
  }

  const phoneHmac = hashPhoneForLookup(canonical);
  const ipHash = hashDeterministicToken(params.ipAddress);
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 3_600_000);

  const ipChallengeCountRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.otpChallenges)
    .where(and(eq(schema.otpChallenges.ipHash, ipHash), gte(schema.otpChallenges.createdAt, oneHourAgo)));
  if ((ipChallengeCountRows[0]?.count ?? 0) >= OTP_MAX_REQUESTS_PER_IP_PER_HOUR) {
    throw new OtpAuthError(
      "RATE_LIMITED",
      "Too many OTP requests from this network. Please wait before trying again."
    );
  }

  const recentChallenges = await db
    .select({
      createdAt: schema.otpChallenges.createdAt,
    })
    .from(schema.otpChallenges)
    .where(
      and(
        eq(schema.otpChallenges.phoneHmac, phoneHmac),
        gte(schema.otpChallenges.createdAt, oneHourAgo)
      )
    )
    .orderBy(desc(schema.otpChallenges.createdAt));

  if (recentChallenges.length >= OTP_MAX_REQUESTS_PER_HOUR) {
    throw new OtpAuthError(
      "RATE_LIMITED",
      "Maximum 5 OTP requests per hour reached. Please wait before trying again."
    );
  }

  const latest = recentChallenges[0];
  if (latest && now.getTime() - latest.createdAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
    throw new OtpAuthError(
      "COOLDOWN_ACTIVE",
      "Please wait 30 seconds before requesting another OTP."
    );
  }

  const otpCode = String(crypto.randomInt(100_000, 1_000_000));
  const otpHash = hashOtpCode(phoneHmac, otpCode);

  await db.insert(schema.otpChallenges).values({
    phoneHmac,
    otpHash,
    expiresAt: new Date(now.getTime() + OTP_TTL_MS),
    ipHash,
  });

  const env = getEnv();
  const maskedPhone = `+91••••••${canonical.slice(-4)}`;
  console.info(`[auth:otp] issued challenge for ${maskedPhone} via ${env.SMS_PROVIDER}`);

  if (env.ALLOW_DEV_OTP_BYPASS && env.NODE_ENV !== "production") {
    return {
      maskedPhone,
      devSandboxHint: `Local sandbox mode active: use ${otpCode} or test code 123456`,
    };
  }

  return { maskedPhone };
}

/**
 * Shared 6-digit OTP challenge validation & single-use verification guard.
 * Used by both +91 OTP sign-in and +91 phone-linking flows (`FR-001`).
 */
export async function verifyPhoneChallengeCode(
  db: AppDb,
  params: { phoneInput: string; code: string }
): Promise<{ canonical: string; phoneHmac: string; challengeId: string }> {
  let canonical: string;
  try {
    canonical = normalizeIndianPhone(params.phoneInput);
  } catch (err) {
    throw new OtpAuthError(
      "INVALID_PHONE",
      err instanceof Error ? err.message : "Invalid +91 mobile number"
    );
  }

  const phoneHmac = hashPhoneForLookup(canonical);
  const now = new Date();
  const env = getEnv();

  const challenges = await db
    .select()
    .from(schema.otpChallenges)
    .where(and(eq(schema.otpChallenges.phoneHmac, phoneHmac), isNull(schema.otpChallenges.consumedAt)))
    .orderBy(desc(schema.otpChallenges.createdAt))
    .limit(1);

  const challenge = challenges[0];
  if (!challenge || challenge.expiresAt.getTime() < now.getTime()) {
    throw new OtpAuthError("OTP_EXPIRED", "OTP has expired or was not requested. Request a new code.");
  }

  if (challenge.attempts >= OTP_MAX_VERIFY_ATTEMPTS) {
    throw new OtpAuthError(
      "RATE_LIMITED",
      "Too many incorrect attempts. Request a fresh OTP."
    );
  }

  const submittedHash = hashOtpCode(phoneHmac, params.code);
  const hashMatches = crypto.timingSafeEqual(
    Buffer.from(submittedHash, "hex"),
    Buffer.from(challenge.otpHash, "hex")
  );
  const sandboxMatch =
    env.ALLOW_DEV_OTP_BYPASS && env.NODE_ENV !== "production" && params.code === "123456";

  if (!hashMatches && !sandboxMatch) {
    const updated = await db
      .update(schema.otpChallenges)
      .set({ attempts: sql`${schema.otpChallenges.attempts} + 1` })
      .where(
        and(
          eq(schema.otpChallenges.id, challenge.id),
          isNull(schema.otpChallenges.consumedAt),
          lt(schema.otpChallenges.attempts, OTP_MAX_VERIFY_ATTEMPTS)
        )
      )
      .returning({ attempts: schema.otpChallenges.attempts });
    if (!updated[0]) {
      throw new OtpAuthError(
        "RATE_LIMITED",
        "Too many incorrect attempts. Request a fresh OTP."
      );
    }
    throw new OtpAuthError("OTP_INVALID", "Incorrect 6-digit verification code.");
  }

  return { canonical, phoneHmac, challengeId: challenge.id };
}

/**
 * Verifies 6-digit OTP and returns existing or newly registered `buyer` userId.
 * New registrations enforce DPDP consent recording and launch-market assignment.
 */
export async function verifyOtpChallenge(
  db: AppDb,
  params: {
    phoneInput: string;
    code: string;
    fullName?: string;
    citySlug?: "mumbai";
    email?: string;
    ipAddress: string;
  }
): Promise<{ userId: string; isNewUser: boolean }> {
  const { canonical, phoneHmac, challengeId } = await verifyPhoneChallengeCode(db, {
    phoneInput: params.phoneInput,
    code: params.code,
  });
  const now = new Date();

  const existingUsers = await db
    .select({ id: schema.users.id, deletedAt: schema.users.deletedAt })
    .from(schema.users)
    .where(eq(schema.users.phoneHmac, phoneHmac))
    .limit(1);

  if (existingUsers[0]?.deletedAt) {
    throw new OtpAuthError(
      "ACCOUNT_DELETED",
      "This account has been deactivated under a deletion request. Contact grievance@convoy.in for assistance."
    );
  }

  if (existingUsers[0]) {
    const consumed = await db
      .update(schema.otpChallenges)
      .set({ consumedAt: now })
      .where(and(eq(schema.otpChallenges.id, challengeId), isNull(schema.otpChallenges.consumedAt)))
      .returning({ id: schema.otpChallenges.id });
    if (!consumed[0]) {
      throw new OtpAuthError("OTP_EXPIRED", "OTP has already been used. Request a fresh code.");
    }
    return { userId: existingUsers[0].id, isNewUser: false };
  }

  if (!params.fullName || !params.citySlug) {
    throw new OtpAuthError(
      "SIGNUP_DETAILS_REQUIRED",
      "First-time accounts require full name and launch market (Mumbai Metropolitan Region)."
    );
  }

  const cityRows = await db
    .select({ id: schema.cities.id, name: schema.cities.name })
    .from(schema.cities)
    .where(eq(schema.cities.slug, params.citySlug))
    .limit(1);
  const city = cityRows[0];
  if (!city) {
    throw new Error(`Missing city record for slug ${params.citySlug}`);
  }

  const fullName = params.fullName;
  return db.transaction(async (tx) => {
    const consumed = await tx
      .update(schema.otpChallenges)
      .set({ consumedAt: now })
      .where(and(eq(schema.otpChallenges.id, challengeId), isNull(schema.otpChallenges.consumedAt)))
      .returning({ id: schema.otpChallenges.id });
    if (!consumed[0]) {
      throw new OtpAuthError("OTP_EXPIRED", "OTP has already been used. Request a fresh code.");
    }

    const randomBadge = crypto.randomInt(5000, 9999);
    const [createdUser] = await tx
      .insert(schema.users)
      .values({
        phoneEncrypted: encryptPhone(canonical),
        phoneHmac,
        publicHandle: `Buyer #${randomBadge} · ${city.name}`,
        role: "buyer",
        fullName,
        publicDisplayName: toPublicDisplayName(fullName),
        email: params.email || null,
        cityId: city.id,
        consentAt: now,
      })
      .returning({ id: schema.users.id });

    if (!createdUser) {
      throw new Error("Failed to create user account");
    }

    await tx.insert(schema.notificationPreferences).values({
      userId: createdUser.id,
      whatsappOptIn: true,
      smsOptIn: true,
      emailOptIn: Boolean(params.email),
    });

    await recordConsent(tx as unknown as AppDb, {
      userId: createdUser.id,
      purpose: "dpdp_signup",
      granted: true,
      ipHash: hashDeterministicToken(params.ipAddress),
    });

    return { userId: createdUser.id, isNewUser: true };
  });
}
