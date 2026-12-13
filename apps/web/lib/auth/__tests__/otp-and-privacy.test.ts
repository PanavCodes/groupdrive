import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDb, schema, type AppDb } from "@/lib/db/client";
import { sanitizeRedirectPath } from "@/lib/auth/http";
import { decryptPhoneCiphertext, encryptPhone, hashPhoneForLookup } from "@/lib/privacy/crypto";
import { resetEnvCacheForTest } from "@/lib/validators/env";
import { safeUserTextSchema } from "@/lib/validators/forms";
import { OtpAuthError, requestOtpChallenge, verifyOtpChallenge } from "../otp";

describe("OTP Auth & Anti-Leak Validation Guards", () => {
  let db: AppDb;
  let closeDb: () => Promise<void>;

  beforeAll(async () => {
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
    resetEnvCacheForTest();
    await closeDb();
  });

  it("rejects non-Indian phone numbers cleanly (FR-088)", async () => {
    await expect(
      requestOtpChallenge(db, {
        phoneInput: "+14155551234",
        ipAddress: "127.0.0.1",
      })
    ).rejects.toThrow(OtpAuthError);
  });

  it("blocks sandbox bypass when disabled, enforces cooldown, and preserves OTP until signup details complete", async () => {
    delete process.env.ALLOW_DEV_OTP_BYPASS;
    resetEnvCacheForTest();

    const first = await requestOtpChallenge(db, {
      phoneInput: "9820999888",
      ipAddress: "127.0.0.1",
    });
    expect(first.maskedPhone).toBe("+91••••••9888");
    expect(first.devSandboxHint).toBeUndefined();

    // Without bypass enabled, static code 123456 must fail
    await expect(
      verifyOtpChallenge(db, {
        phoneInput: "+919820999888",
        code: "123456",
        ipAddress: "127.0.0.1",
      })
    ).rejects.toMatchObject({ code: "OTP_INVALID" });

    // Immediate resend must be blocked by 30s cooldown
    await expect(
      requestOtpChallenge(db, {
        phoneInput: "+919820999888",
        ipAddress: "127.0.0.1",
      })
    ).rejects.toMatchObject({ code: "COOLDOWN_ACTIVE" });

    // Enable local dev sandbox mode for step-through signup check
    process.env.ALLOW_DEV_OTP_BYPASS = "true";
    resetEnvCacheForTest();

    // Missing name/city triggers SIGNUP_DETAILS_REQUIRED WITHOUT burning challenge
    await expect(
      verifyOtpChallenge(db, {
        phoneInput: "+919820999888",
        code: "123456",
        ipAddress: "127.0.0.1",
      })
    ).rejects.toMatchObject({ code: "SIGNUP_DETAILS_REQUIRED" });

    // Resubmitting with fullName & citySlug completes registration smoothly
    const verified = await verifyOtpChallenge(db, {
      phoneInput: "+919820999888",
      code: "123456",
      fullName: "Kiran Kulkarni",
      citySlug: "mumbai",
      ipAddress: "127.0.0.1",
    });
    expect(verified.isNewUser).toBe(true);
    expect(verified.userId).toBeTruthy();
  });

  it("blocks phone numbers (including dotted/spaced obfuscation) and WhatsApp group links inside public Q&A messages (docs/14)", () => {
    expect(safeUserTextSchema.safeParse("Call me at +91 98200 12345 please").success).toBe(false);
    expect(safeUserTextSchema.safeParse("Reach 98.200.12345 or 9 8 2 0 0 1 2 3 4 5").success).toBe(
      false
    );
    expect(safeUserTextSchema.safeParse("Join https://chat.whatsapp.com/AbCdEf123").success).toBe(
      false
    );
    expect(
      safeUserTextSchema.safeParse("What is the expected delivery SLA for Pristine White DCA?")
        .success
    ).toBe(true);
  });

  it("blocks open redirects, rejects truncated AES-GCM auth tags, and prevents OTP replay / deleted user crash", async () => {
    expect(sanitizeRedirectPath("//evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/pools/mumbai-tata-nexon-dec")).toBe("/pools/mumbai-tata-nexon-dec");

    const encrypted = encryptPhone("+919820999888");
    const [ivHex, tagHex, dataHex] = encrypted.split(":");
    // Truncated 4-byte GCM auth tag must be rejected explicitly
    expect(() => decryptPhoneCiphertext(`${ivHex}:${tagHex?.slice(0, 8)}:${dataHex}`)).toThrow();

    // OTP replay after consumption must fail cleanly with OTP_EXPIRED
    process.env.ALLOW_DEV_OTP_BYPASS = "true";
    resetEnvCacheForTest();
    await requestOtpChallenge(db, {
      phoneInput: "+919820888777",
      ipAddress: "127.0.0.2",
    });
    const firstSignIn = await verifyOtpChallenge(db, {
      phoneInput: "+919820888777",
      code: "123456",
      fullName: "Neha Rao",
      citySlug: "mumbai",
      ipAddress: "127.0.0.2",
    });
    expect(firstSignIn.isNewUser).toBe(true);

    await expect(
      verifyOtpChallenge(db, {
        phoneInput: "+919820888777",
        code: "123456",
        ipAddress: "127.0.0.2",
      })
    ).rejects.toMatchObject({ code: "OTP_EXPIRED" });

    // Deleted users must fail cleanly with ACCOUNT_DELETED instead of unique-index 500 crash
    await db.insert(schema.users).values({
      phoneEncrypted: encryptPhone("+919820777666"),
      phoneHmac: hashPhoneForLookup("+919820777666"),
      publicHandle: "Deleted Buyer",
      role: "buyer",
      fullName: "Deleted User",
      publicDisplayName: "Deleted U.",
      cityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      consentAt: new Date(),
      deletedAt: new Date(),
    });
    await requestOtpChallenge(db, {
      phoneInput: "+919820777666",
      ipAddress: "127.0.0.3",
    });
    await expect(
      verifyOtpChallenge(db, {
        phoneInput: "+919820777666",
        code: "123456",
        ipAddress: "127.0.0.3",
      })
    ).rejects.toMatchObject({ code: "ACCOUNT_DELETED" });
  });
});
