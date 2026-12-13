import crypto from "node:crypto";
import { getEnv } from "../validators/env";

const INDIA_MOBILE_REGEX = /^\+91[6-9]\d{9}$/;

/**
 * Normalizes an Indian mobile number to canonical `+91XXXXXXXXXX` format.
 * Rejects non-India numbers per FR-001 / FR-088 (+91 allow-list).
 */
export function normalizeIndianPhone(input: string): string {
  const digits = input.replace(/[^\d+]/g, "");
  let normalized = digits;
  if (/^[6-9]\d{9}$/.test(digits)) {
    normalized = `+91${digits}`;
  } else if (/^91[6-9]\d{9}$/.test(digits)) {
    normalized = `+${digits}`;
  } else if (/^0[6-9]\d{9}$/.test(digits)) {
    normalized = `+91${digits.slice(1)}`;
  }

  if (!INDIA_MOBILE_REGEX.test(normalized)) {
    throw new Error("Only valid +91 Indian 10-digit mobile numbers are supported");
  }
  return normalized;
}

/**
 * Computes deterministic HMAC-SHA256 lookup token for normalized phone numbers.
 */
export function hashPhoneForLookup(normalizedPhone: string): string {
  const env = getEnv();
  const key = Buffer.from(env.PHONE_HMAC_KEY, "hex");
  return crypto.createHmac("sha256", key).update(normalizedPhone).digest("hex");
}

/**
 * Encrypts a canonical +91 phone number with AES-256-GCM authenticated encryption.
 */
export function encryptPhone(normalizedPhone: string): string {
  const canonical = normalizeIndianPhone(normalizedPhone);
  const env = getEnv();
  const key = Buffer.from(env.PHONE_ENCRYPTION_KEY, "hex");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(canonical, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypts AES-256-GCM phone ciphertext; must ONLY be called from `lib/privacy/reveal.ts`.
 */
export function decryptPhoneCiphertext(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted phone payload");
  }
  const [ivHex, tagHex, dataHex] = parts as [string, string, string];
  const iv = Buffer.from(ivHex, "hex");
  const authTag = Buffer.from(tagHex, "hex");
  if (iv.length !== 12 || authTag.length !== 16) {
    throw new Error("Malformed encrypted phone payload parameters");
  }
  const env = getEnv();
  const key = Buffer.from(env.PHONE_ENCRYPTION_KEY, "hex");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv, {
    authTagLength: 16,
  });
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

/**
 * Formats public display name as First Name + Last Initial only (FR-002).
 */
export function toPublicDisplayName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "Buyer";
  if (parts.length === 1) return parts[0]!;
  const lastInitial = parts[parts.length - 1]!.charAt(0).toUpperCase();
  return `${parts[0]} ${lastInitial}.`;
}

/**
 * Hashes arbitrary IP / token values cleanly without exposing raw PII.
 */
export function hashDeterministicToken(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}
