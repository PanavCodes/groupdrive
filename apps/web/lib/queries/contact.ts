import crypto from "node:crypto";
import { and, eq, gte, sql } from "drizzle-orm";
import { schema, type AppDb } from "@/lib/db/client";
import { verifyTurnstileIfConfigured } from "@/lib/auth/otp";
import { WAITLIST_CITIES, type WaitlistCitySlug } from "@/lib/market";
import {
  prepareOptionalContactPhone,
  prepareWaitlistContact,
} from "@/lib/privacy/contact";
import { hashDeterministicToken } from "@/lib/privacy/crypto";
import type { CONTACT_INQUIRY_TOPICS } from "@/lib/validators/forms";

const CONTACT_HOURLY_IP_LIMIT = 5;
const WAITLIST_HOURLY_IP_LIMIT = 10;

export class PublicSubmissionError extends Error {
  readonly code: "TURNSTILE_FAILED" | "INVALID_PHONE" | "RATE_LIMITED" | "INVALID_CITY";
  readonly field?: string;

  constructor(
    code: PublicSubmissionError["code"],
    message: string,
    field?: string
  ) {
    super(message);
    this.name = "PublicSubmissionError";
    this.code = code;
    this.field = field;
  }
}

function generateInquiryReferenceCode(): string {
  const token = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `CD-INQ-${token}`;
}

export async function submitContactInquiry(
  db: AppDb,
  params: {
    name: string;
    email: string;
    phoneInput?: string;
    topic: (typeof CONTACT_INQUIRY_TOPICS)[number];
    citySlug: string;
    message: string;
    ipAddress: string;
    turnstileToken?: string;
  }
): Promise<{ ok: true; referenceCode: string; status: "open"; phoneMasked: string | null }> {
  const turnstileOk = await verifyTurnstileIfConfigured(params.turnstileToken);
  if (!turnstileOk) {
    throw new PublicSubmissionError(
      "TURNSTILE_FAILED",
      "Bot verification failed. Please retry."
    );
  }

  let preparedPhone: ReturnType<typeof prepareOptionalContactPhone>;
  try {
    preparedPhone = prepareOptionalContactPhone(params.phoneInput);
  } catch (err) {
    throw new PublicSubmissionError(
      "INVALID_PHONE",
      err instanceof Error ? err.message : "Enter a valid +91 mobile number",
      "phoneInput"
    );
  }

  const ipHash = hashDeterministicToken(params.ipAddress);
  const oneHourAgo = new Date(Date.now() - 3_600_000);
  const recentRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.contactInquiries)
    .where(
      and(
        eq(schema.contactInquiries.ipHash, ipHash),
        gte(schema.contactInquiries.createdAt, oneHourAgo)
      )
    );

  if ((recentRows[0]?.count ?? 0) >= CONTACT_HOURLY_IP_LIMIT) {
    throw new PublicSubmissionError(
      "RATE_LIMITED",
      "Too many inquiries submitted from this network in the last hour. Please try again later."
    );
  }

  const referenceCode = generateInquiryReferenceCode();
  const normalizedEmail = params.email.trim().toLowerCase();

  await db.insert(schema.contactInquiries).values({
    referenceCode,
    name: params.name.trim(),
    email: normalizedEmail,
    phoneEncrypted: preparedPhone.phoneEncrypted,
    phoneHmac: preparedPhone.phoneHmac,
    phoneMasked: preparedPhone.phoneMasked,
    topic: params.topic,
    citySlug: params.citySlug.trim().toLowerCase(),
    message: params.message.trim(),
    status: "open",
    ipHash,
  });

  console.info(`[contact:inquiry] stored ${referenceCode} topic=${params.topic}`);

  return {
    ok: true,
    referenceCode,
    status: "open",
    phoneMasked: preparedPhone.phoneMasked,
  };
}

export async function submitCityWaitlist(
  db: AppDb,
  params: {
    citySlug: WaitlistCitySlug;
    contactChannel: "email" | "phone";
    email?: string;
    phoneInput?: string;
    preferredModel?: string;
    ipAddress: string;
    turnstileToken?: string;
  }
): Promise<{ ok: true; citySlug: WaitlistCitySlug; cityName: string; contactMasked: string }> {
  const turnstileOk = await verifyTurnstileIfConfigured(params.turnstileToken);
  if (!turnstileOk) {
    throw new PublicSubmissionError(
      "TURNSTILE_FAILED",
      "Bot verification failed. Please retry."
    );
  }

  const cityMeta = WAITLIST_CITIES.find((c) => c.slug === params.citySlug);
  if (!cityMeta) {
    throw new PublicSubmissionError("INVALID_CITY", "Unsupported expansion city.", "citySlug");
  }

  let preparedContact: ReturnType<typeof prepareWaitlistContact>;
  try {
    preparedContact = prepareWaitlistContact({
      contactChannel: params.contactChannel,
      email: params.email,
      phoneInput: params.phoneInput,
    });
  } catch (err) {
    throw new PublicSubmissionError(
      "INVALID_PHONE",
      err instanceof Error ? err.message : "Enter valid contact details",
      params.contactChannel === "phone" ? "phoneInput" : "email"
    );
  }

  const ipHash = hashDeterministicToken(params.ipAddress);
  const oneHourAgo = new Date(Date.now() - 3_600_000);
  const recentRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.cityWaitlist)
    .where(
      and(
        eq(schema.cityWaitlist.ipHash, ipHash),
        gte(schema.cityWaitlist.createdAt, oneHourAgo)
      )
    );

  if ((recentRows[0]?.count ?? 0) >= WAITLIST_HOURLY_IP_LIMIT) {
    throw new PublicSubmissionError(
      "RATE_LIMITED",
      "Too many launch-alert requests from this network. Please try again later."
    );
  }

  const now = new Date();
  const preferredModelClean = params.preferredModel?.trim() ? params.preferredModel.trim() : null;

  await db
    .insert(schema.cityWaitlist)
    .values({
      citySlug: cityMeta.slug,
      cityName: cityMeta.name,
      contactChannel: preparedContact.contactChannel,
      email: preparedContact.email,
      phoneEncrypted: preparedContact.phoneEncrypted,
      contactHash: preparedContact.contactHash,
      contactMasked: preparedContact.contactMasked,
      preferredModel: preferredModelClean,
      ipHash,
      consentAt: now,
    })
    .onConflictDoUpdate({
      target: [schema.cityWaitlist.citySlug, schema.cityWaitlist.contactHash],
      set: {
        preferredModel: preferredModelClean,
        consentAt: now,
      },
    });

  console.info(`[waitlist] saved launch alert for city=${cityMeta.slug}`);

  return {
    ok: true,
    citySlug: cityMeta.slug,
    cityName: cityMeta.name,
    contactMasked: preparedContact.contactMasked,
  };
}
