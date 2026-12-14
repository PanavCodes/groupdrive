import {
  encryptPhone,
  hashDeterministicToken,
  hashPhoneForLookup,
  normalizeIndianPhone,
} from "./crypto";

export interface PreparedOptionalPhone {
  phoneEncrypted: string | null;
  phoneHmac: string | null;
  phoneMasked: string | null;
}

/**
 * Encrypts and masks an optional `+91` mobile number for contact forms,
 * never storing raw phone digits in Postgres outside ciphertext (`docs/14`).
 */
export function prepareOptionalContactPhone(rawPhone?: string): PreparedOptionalPhone {
  const trimmed = rawPhone?.trim() ?? "";
  if (!trimmed) {
    return { phoneEncrypted: null, phoneHmac: null, phoneMasked: null };
  }
  const canonical = normalizeIndianPhone(trimmed);
  return {
    phoneEncrypted: encryptPhone(canonical),
    phoneHmac: hashPhoneForLookup(canonical),
    phoneMasked: `+91••••••${canonical.slice(-4)}`,
  };
}

/**
 * Masks an email address for admin/confirmation readouts (e.g., `r***@domain.com`).
 */
export function maskEmailAddress(email: string): string {
  const trimmed = email.trim().toLowerCase();
  const atIndex = trimmed.indexOf("@");
  if (atIndex <= 0) return "***";
  const local = trimmed.slice(0, atIndex);
  const domain = trimmed.slice(atIndex + 1);
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${domain}`;
}

export interface PreparedWaitlistContact {
  contactChannel: "email" | "phone";
  email: string | null;
  phoneEncrypted: string | null;
  contactHash: string;
  contactMasked: string;
}

/**
 * Normalizes, encrypts/hashes, and masks a city-expansion waitlist contact.
 */
export function prepareWaitlistContact(params: {
  contactChannel: "email" | "phone";
  email?: string;
  phoneInput?: string;
}): PreparedWaitlistContact {
  if (params.contactChannel === "phone") {
    const canonical = normalizeIndianPhone(params.phoneInput ?? "");
    return {
      contactChannel: "phone",
      email: null,
      phoneEncrypted: encryptPhone(canonical),
      contactHash: hashPhoneForLookup(canonical),
      contactMasked: `+91••••••${canonical.slice(-4)}`,
    };
  }

  const normalizedEmail = (params.email ?? "").trim().toLowerCase();
  if (!normalizedEmail) {
    throw new Error("Enter a valid email address");
  }
  return {
    contactChannel: "email",
    email: normalizedEmail,
    phoneEncrypted: null,
    contactHash: hashDeterministicToken(`email:${normalizedEmail}`),
    contactMasked: maskEmailAddress(normalizedEmail),
  };
}
