import crypto from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { eq, sql } from "drizzle-orm";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { createTestDb, schema, type AppDb } from "@/lib/db/client";
import { hashDeterministicToken, encryptPhone, hashPhoneForLookup } from "@/lib/privacy/crypto";
import { resetEnvCacheForTest } from "@/lib/validators/env";
import {
  CredentialAuthError,
  getAccountSecuritySummary,
  linkVerifiedPhoneToUser,
  loginWithPassword,
  registerWithEmailPassword,
  requestPasswordReset,
  resendEmailVerification,
  resetPasswordWithToken,
  setOrChangeBuyerPassword,
  verifyBuyerReauth,
  verifyEmailWithToken,
} from "../credentials";
import {
  GoogleAuthError,
  issueReauthProofCookie,
  linkGoogleIdentityToUser,
  resolveGoogleBuyerLogin,
  verifyGoogleIdToken,
  verifyReauthProofCookie,
} from "../google";
import { requestOtpChallenge } from "../otp";
import { checkBreachedPassword, hashPassword, verifyPassword } from "../password";

describe("Password, Verified Phone Linking, and Google OAuth Auth Stack", () => {
  let db: AppDb;
  let closeDb: () => Promise<void>;

  beforeAll(async () => {
    process.env.ALLOW_DEV_OTP_BYPASS = "true";
    resetEnvCacheForTest();
    const instance = await createTestDb();
    db = instance.db;
    closeDb = instance.close;
    await db.insert(schema.cities).values({
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      name: "Mumbai",
      state: "Maharashtra",
      stateCode: "MH",
      slug: "mumbai",
    });
  });

  afterAll(async () => {
    delete process.env.ALLOW_DEV_OTP_BYPASS;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
    resetEnvCacheForTest();
    await closeDb();
  });

  it(
    "hashes passwords with OWASP scrypt N=2^17 r=8 p=1 and unique per-user salts",
    { timeout: 20000 },
    async () => {
      const h1 = await hashPassword("ConvoyUnique!2026");
      const h2 = await hashPassword("ConvoyUnique!2026");
      expect(h1).toMatch(/^scrypt\$131072\$8\$1\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
      expect(h2).not.toBe(h1);
      expect(await verifyPassword("ConvoyUnique!2026", h1)).toBe(true);
      expect(await verifyPassword("WrongPassword1", h1)).toBe(false);
      expect(await verifyPassword("ConvoyUnique!2026", "malformed$hash")).toBe(false);
    }
  );

  it("blocks breached passwords via HIBP k-anonymity lookup and offline fallback", async () => {
    const offlineHit = await checkBreachedPassword("password1234");
    expect(offlineHit.breached).toBe(true);

    const leaked = "BreachedSample#991";
    const sha1 = crypto.createHash("sha1").update(leaked, "utf8").digest("hex").toUpperCase();
    const prefix = sha1.slice(0, 5);
    const suffix = sha1.slice(5);

    const hitFetch = (async (input: URL | RequestInfo) => {
      expect(String(input)).toContain(prefix);
      return new Response(`${suffix}:42\r\nDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEA:2\r\n`, {
        status: 200,
      });
    }) as typeof fetch;

    const leakedResult = await checkBreachedPassword(leaked, hitFetch);
    expect(leakedResult.breached).toBe(true);
    expect(leakedResult.count).toBe(42);

    const cleanResult = await checkBreachedPassword("FreshSaffron#River992", hitFetch);
    expect(cleanResult.breached).toBe(false);
  });

  it(
    "enforces HIBP rejection on signup, requires email verification, verifies phone linking, and blocks duplicate phones",
    { timeout: 30000 },
    async () => {
      await expect(
        registerWithEmailPassword(db, {
          fullName: "Rohan Sharma",
          email: "rohan.sharma@example.com",
          password: "password1234",
          citySlug: "mumbai",
          ipAddress: "10.10.1.1",
        })
      ).rejects.toMatchObject({ code: "BREACHED_PASSWORD" });

      const reg = await registerWithEmailPassword(db, {
        fullName: "Rohan Sharma",
        email: "Rohan.Sharma@Example.com",
        password: "SaffronDrive!2026",
        citySlug: "mumbai",
        ipAddress: "10.10.1.2",
        breachCheckFn: async () => ({ breached: false, count: 0 }),
      });
      expect(reg.ok).toBe(true);
      expect(reg.devSandboxVerifyToken).toBeTruthy();

      // Unverified email + wrong password gives generic INVALID_CREDENTIALS (no enumeration leak)
      await expect(
        loginWithPassword(db, {
          identifier: "rohan.sharma@example.com",
          password: "WrongPassword99",
          ipAddress: "10.10.1.2",
        })
      ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });

      // Resend verification produces a newer single-use token
      const resent = await resendEmailVerification(db, {
        email: "rohan.sharma@example.com",
        ipAddress: "10.10.1.2",
      });
      expect(resent.devSandboxVerifyToken).toBeTruthy();

      const { userId } = await verifyEmailWithToken(db, {
        token: resent.devSandboxVerifyToken!,
        ipAddress: "10.10.1.2",
      });

      // Single-use verify token cannot be replayed
      await expect(
        verifyEmailWithToken(db, {
          token: resent.devSandboxVerifyToken!,
          ipAddress: "10.10.1.2",
        })
      ).rejects.toMatchObject({ code: "INVALID_TOKEN" });

      // Case-insensitive login succeeds once verified
      const loggedIn = await loginWithPassword(db, {
        identifier: "ROHAN.SHARMA@example.com",
        password: "SaffronDrive!2026",
        ipAddress: "10.10.1.2",
      });
      expect(loggedIn.userId).toBe(userId);

      // Request OTP and link verified +91 mobile to buyer
      await requestOtpChallenge(db, {
        phoneInput: "+919820111222",
        ipAddress: "10.10.1.2",
      });
      const linked = await linkVerifiedPhoneToUser(db, {
        userId,
        phoneInput: "9820111222",
        code: "123456",
        ipAddress: "10.10.1.2",
      });
      expect(linked.maskedPhone).toBe("+91••••••1222");

      // Can now sign in with +91 mobile + password too
      const byPhone = await loginWithPassword(db, {
        identifier: "9820111222",
        password: "SaffronDrive!2026",
        ipAddress: "10.10.1.2",
      });
      expect(byPhone.userId).toBe(userId);

      // Register second account and verify linking same verified phone is blocked cleanly
      const secondReg = await registerWithEmailPassword(db, {
        fullName: "Meera Nair",
        email: "meera.nair@example.com",
        password: "EmeraldPulse!2026",
        citySlug: "mumbai",
        ipAddress: "10.10.1.3",
        breachCheckFn: async () => ({ breached: false, count: 0 }),
      });
      const secondVerified = await verifyEmailWithToken(db, {
        token: secondReg.devSandboxVerifyToken!,
        ipAddress: "10.10.1.3",
      });
      await db
        .update(schema.otpChallenges)
        .set({ createdAt: new Date(Date.now() - 60_000) })
        .where(eq(schema.otpChallenges.phoneHmac, hashPhoneForLookup("+919820111222")));
      await requestOtpChallenge(db, {
        phoneInput: "+919820111222",
        ipAddress: "10.10.1.3",
      });
      await expect(
        linkVerifiedPhoneToUser(db, {
          userId: secondVerified.userId,
          phoneInput: "+919820111222",
          code: "123456",
          ipAddress: "10.10.1.3",
        })
      ).rejects.toMatchObject({ code: "PHONE_ALREADY_LINKED" });
    }
  );

  it(
    "revokes all sessions on password reset, revokes other sessions on change, and blocks dealer/admin password access",
    { timeout: 30000 },
    async () => {
      const reg = await registerWithEmailPassword(db, {
        fullName: "Kabir Verma",
        email: "kabir.verma@example.com",
        password: "TeakHighway!2026",
        citySlug: "mumbai",
        ipAddress: "10.20.1.1",
        breachCheckFn: async () => ({ breached: false, count: 0 }),
      });
      const { userId } = await verifyEmailWithToken(db, {
        token: reg.devSandboxVerifyToken!,
        ipAddress: "10.20.1.1",
      });

      const s1Hash = hashDeterministicToken(crypto.randomBytes(16).toString("hex"));
      const s2Hash = hashDeterministicToken(crypto.randomBytes(16).toString("hex"));
      const expiresAt = new Date(Date.now() + 86_400_000);
      await db.insert(schema.userSessions).values([
        { userId, tokenHash: s1Hash, expiresAt },
        { userId, tokenHash: s2Hash, expiresAt },
      ]);

      // Changing password keeps s1 alive and revokes s2
      await setOrChangeBuyerPassword(db, {
        userId,
        currentPassword: "TeakHighway!2026",
        newPassword: "BasaltDrive!2026",
        currentSessionTokenHash: s1Hash,
        breachCheckFn: async () => ({ breached: false, count: 0 }),
      });

      const activeAfterChange = await db
        .select({ tokenHash: schema.userSessions.tokenHash, revokedAt: schema.userSessions.revokedAt })
        .from(schema.userSessions)
        .where(eq(schema.userSessions.userId, userId));

      const s1Row = activeAfterChange.find((r) => r.tokenHash === s1Hash);
      const s2Row = activeAfterChange.find((r) => r.tokenHash === s2Hash);
      expect(s1Row?.revokedAt).toBeNull();
      expect(s2Row?.revokedAt).not.toBeNull();

      // Forgot password is uniform for unknown email and returns token in sandbox for known email
      const unknownReset = await requestPasswordReset(db, {
        email: "nobody.unknown@example.com",
        ipAddress: "10.20.1.1",
      });
      expect(unknownReset.ok).toBe(true);
      expect(unknownReset.devSandboxResetToken).toBeUndefined();

      const realReset = await requestPasswordReset(db, {
        email: "kabir.verma@example.com",
        ipAddress: "10.20.1.1",
      });
      expect(realReset.devSandboxResetToken).toBeTruthy();

      await resetPasswordWithToken(db, {
        token: realReset.devSandboxResetToken!,
        newPassword: "CanyonTorque!2026",
        ipAddress: "10.20.1.1",
        breachCheckFn: async () => ({ breached: false, count: 0 }),
      });

      // All sessions must now be revoked
      const allRevoked = await db
        .select({ revokedAt: schema.userSessions.revokedAt })
        .from(schema.userSessions)
        .where(eq(schema.userSessions.userId, userId));
      expect(allRevoked.every((r) => r.revokedAt !== null)).toBe(true);

      // Token cannot be reused
      await expect(
        resetPasswordWithToken(db, {
          token: realReset.devSandboxResetToken!,
          newPassword: "SecondTorque!2026",
          ipAddress: "10.20.1.1",
          breachCheckFn: async () => ({ breached: false, count: 0 }),
        })
      ).rejects.toMatchObject({ code: "INVALID_TOKEN" });

      // Dealer account cannot register password auth or sign in via password
      const dealerPhone = "+919820777888";
      const [dealer] = await db
        .insert(schema.users)
        .values({
          phoneEncrypted: encryptPhone(dealerPhone),
          phoneHmac: hashPhoneForLookup(dealerPhone),
          email: "dealer.ops@example.com",
          emailVerified: true,
          publicHandle: "Dealer Test",
          role: "dealer",
          fullName: "Dealer Partner",
          publicDisplayName: "Dealer Partner",
          cityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          consentAt: new Date(),
        })
        .returning({ id: schema.users.id });

      await expect(
        setOrChangeBuyerPassword(db, {
          userId: dealer!.id,
          newPassword: "DealerSecret!2026",
          breachCheckFn: async () => ({ breached: false, count: 0 }),
        })
      ).rejects.toMatchObject({ code: "ROLE_REQUIRES_OTP" });
    }
  );

  it("validates Google ID tokens strictly, blocks unverified/nonce-mismatch, prevents auto-merge, and requires re-auth before linking", async () => {
    const { publicKey, privateKey } = await generateKeyPair("ES256");
    const jwk = await exportJWK(publicKey);
    jwk.kid = "test-google-key-1";
    jwk.alg = "ES256";
    const localJwks = createLocalJWKSet({ keys: [jwk] });

    const clientId = "test-google-client.apps.googleusercontent.com";
    const validNonce = "nonce-test-value-123456";

    const validJwt = await new SignJWT({
      sub: "google-sub-10001",
      email: "Anya.Patel@gmail.com",
      email_verified: true,
      nonce: validNonce,
      name: "Anya Patel",
    })
      .setProtectedHeader({ alg: "ES256", kid: "test-google-key-1" })
      .setIssuer("https://accounts.google.com")
      .setAudience(clientId)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);

    const claims = await verifyGoogleIdToken(validJwt, {
      expectedNonce: validNonce,
      clientId,
      jwks: localJwks,
    });
    expect(claims.subject).toBe("google-sub-10001");
    expect(claims.email).toBe("anya.patel@gmail.com");

    // Wrong nonce rejected
    await expect(
      verifyGoogleIdToken(validJwt, {
        expectedNonce: "wrong-nonce",
        clientId,
        jwks: localJwks,
      })
    ).rejects.toMatchObject({ code: "INVALID_ID_TOKEN" });

    // Unverified Google email rejected
    const unverifiedJwt = await new SignJWT({
      sub: "google-sub-unverified",
      email: "unverified@gmail.com",
      email_verified: false,
      nonce: validNonce,
    })
      .setProtectedHeader({ alg: "ES256", kid: "test-google-key-1" })
      .setIssuer("https://accounts.google.com")
      .setAudience(clientId)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);

    await expect(
      verifyGoogleIdToken(unverifiedJwt, {
        expectedNonce: validNonce,
        clientId,
        jwks: localJwks,
      })
    ).rejects.toMatchObject({ code: "UNVERIFIED_EMAIL" });

    // Fresh Google login provisions buyer with null phoneEncrypted and auth_identities link
    const firstGoogleLogin = await resolveGoogleBuyerLogin(db, {
      claims,
      ipAddress: "10.30.1.1",
    });
    expect(firstGoogleLogin.isNewUser).toBe(true);

    const summary = await getAccountSecuritySummary(db, firstGoogleLogin.userId);
    expect(summary.hasVerifiedPhone).toBe(false);
    expect(summary.providers).toContain("google");

    // Repeat Google login resolves by `sub` even if user's Google email string varies
    const repeatGoogleLogin = await resolveGoogleBuyerLogin(db, {
      claims: { ...claims, email: "anya.alias@gmail.com" },
      ipAddress: "10.30.1.2",
    });
    expect(repeatGoogleLogin.isNewUser).toBe(false);
    expect(repeatGoogleLogin.userId).toBe(firstGoogleLogin.userId);

    // Existing email/password buyer MUST NOT be silently merged by email match on Google login
    const existingReg = await registerWithEmailPassword(db, {
      fullName: "Devika Joshi",
      email: "devika.joshi@example.com",
      password: "HarrierRidge!2026",
      citySlug: "mumbai",
      ipAddress: "10.30.1.3",
      breachCheckFn: async () => ({ breached: false, count: 0 }),
    });
    const verifiedExisting = await verifyEmailWithToken(db, {
      token: existingReg.devSandboxVerifyToken!,
      ipAddress: "10.30.1.3",
    });

    await expect(
      resolveGoogleBuyerLogin(db, {
        claims: {
          subject: "google-sub-devika-attacker-or-owner",
          email: "devika.joshi@example.com",
          emailVerified: true,
          fullName: "Devika Joshi",
        },
        ipAddress: "10.30.1.4",
      })
    ).rejects.toMatchObject({ code: "ACCOUNT_EXISTS_REAUTH_REQUIRED" });

    // Re-auth with password before issuing proof cookie & explicitly linking Google identity
    await verifyBuyerReauth(db, {
      userId: verifiedExisting.userId,
      method: "password",
      currentPassword: "HarrierRidge!2026",
      ipAddress: "10.30.1.3",
    });
    const proof = issueReauthProofCookie(verifiedExisting.userId);
    expect(verifyReauthProofCookie(proof, verifiedExisting.userId)).toBe(true);
    expect(verifyReauthProofCookie(proof, firstGoogleLogin.userId)).toBe(false);

    await linkGoogleIdentityToUser(db, {
      userId: verifiedExisting.userId,
      claims: {
        subject: "google-sub-devika-verified",
        email: "devika.joshi@example.com",
        emailVerified: true,
        fullName: "Devika Joshi",
      },
      ipAddress: "10.30.1.3",
    });

    // Cannot steal another user's linked Google subject
    await expect(
      linkGoogleIdentityToUser(db, {
        userId: firstGoogleLogin.userId,
        claims: {
          subject: "google-sub-devika-verified",
          email: "devika.joshi@example.com",
          emailVerified: true,
          fullName: "Devika Joshi",
        },
        ipAddress: "10.30.1.5",
      })
    ).rejects.toBeInstanceOf(GoogleAuthError);
  });

  it(
    "rate-limits repeated failed password logins per identifier",
    { timeout: 30000 },
    async () => {
      const reg = await registerWithEmailPassword(db, {
        fullName: "Nikhil Kulkarni",
        email: "nikhil.ratelimit@example.com",
        password: "ThrottleSafe!2026",
        citySlug: "mumbai",
        ipAddress: "10.40.1.1",
        breachCheckFn: async () => ({ breached: false, count: 0 }),
      });
      await verifyEmailWithToken(db, {
        token: reg.devSandboxVerifyToken!,
        ipAddress: "10.40.1.1",
      });

      for (let i = 0; i < 8; i += 1) {
        await expect(
          loginWithPassword(db, {
            identifier: "nikhil.ratelimit@example.com",
            password: `WrongPass!${i}`,
            ipAddress: `10.40.1.${10 + i}`,
          })
        ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });
      }

      await expect(
        loginWithPassword(db, {
          identifier: "nikhil.ratelimit@example.com",
          password: "ThrottleSafe!2026",
          ipAddress: "10.40.1.99",
        })
      ).rejects.toBeInstanceOf(CredentialAuthError);

      // Verify raw sql count on auth_attempts confirms failure recording
      const rows = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(schema.authAttempts);
      expect((rows[0]?.count ?? 0) >= 8).toBe(true);
    }
  );
});
