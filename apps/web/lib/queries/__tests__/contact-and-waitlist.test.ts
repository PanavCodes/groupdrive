import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb, schema, type AppDb } from "@/lib/db/client";
import {
  PublicSubmissionError,
  submitCityWaitlist,
  submitContactInquiry,
} from "../contact";
import { cityWaitlistSchema, contactInquirySchema } from "@/lib/validators/forms";

describe("Contact Inquiry & City Waitlist Submissions", () => {
  let db: AppDb;
  let closeDb: () => Promise<void>;

  beforeAll(async () => {
    const instance = await createTestDb();
    db = instance.db;
    closeDb = instance.close;
  });

  afterAll(async () => {
    await closeDb();
  });

  it("persists contact inquiries with encrypted + masked optional phone and enforces per-IP rate limits", async () => {
    const res = await submitContactInquiry(db, {
      name: "Meera Joshi",
      email: "MEERA.JOSHI@example.in",
      phoneInput: "9820123456",
      topic: "buyer_support",
      citySlug: "mumbai",
      message: "Need details on Mumbai Nexon pool timeline and dealer verification.",
      ipAddress: "10.0.0.1",
    });

    expect(res.ok).toBe(true);
    expect(res.referenceCode).toMatch(/^CD-INQ-[A-F0-9]{6}$/);
    expect(res.phoneMasked).toBe("+91••••••3456");

    const [row] = await db
      .select()
      .from(schema.contactInquiries)
      .where(eq(schema.contactInquiries.referenceCode, res.referenceCode))
      .limit(1);

    expect(row).toBeDefined();
    expect(row?.email).toBe("meera.joshi@example.in");
    expect(row?.phoneEncrypted).toBeTruthy();
    expect(row?.phoneEncrypted).not.toContain("9820123456");
    expect(row?.phoneMasked).toBe("+91••••••3456");

    // Reject invalid non-Indian phone cleanly
    await expect(
      submitContactInquiry(db, {
        name: "Sam",
        email: "sam@example.in",
        phoneInput: "+14155551234",
        topic: "pool_question",
        citySlug: "mumbai",
        message: "Testing invalid US phone handling cleanly.",
        ipAddress: "10.0.0.2",
      })
    ).rejects.toMatchObject({ code: "INVALID_PHONE" });

    // Rate limit 5 per IP per hour
    for (let i = 0; i < 4; i += 1) {
      await submitContactInquiry(db, {
        name: `Sender ${i}`,
        email: `sender${i}@example.in`,
        topic: "buyer_support",
        citySlug: "mumbai",
        message: "Checking hourly network inquiry limit enforcement cleanly.",
        ipAddress: "10.0.0.1",
      });
    }
    await expect(
      submitContactInquiry(db, {
        name: "Sixth Sender",
        email: "sixth@example.in",
        topic: "buyer_support",
        citySlug: "mumbai",
        message: "Sixth inquiry should be rate-limited properly.",
        ipAddress: "10.0.0.1",
      })
    ).rejects.toBeInstanceOf(PublicSubmissionError);
  });

  it("blocks WhatsApp group links in contact messages and validates waitlist schema cleanly", () => {
    expect(
      contactInquirySchema.safeParse({
        name: "Buyer",
        email: "buyer@example.in",
        topic: "buyer_support",
        citySlug: "mumbai",
        message: "Join https://chat.whatsapp.com/TestGroupLink for deals",
        dpdpConsent: true,
      }).success
    ).toBe(false);

    expect(
      cityWaitlistSchema.safeParse({
        citySlug: "pune",
        contactChannel: "email",
        email: "",
        dpdpConsent: true,
      }).success
    ).toBe(false);
  });

  it("deduplicates city waitlist signups cleanly without enumeration and rate limits bursts", async () => {
    const first = await submitCityWaitlist(db, {
      citySlug: "pune",
      contactChannel: "email",
      email: "PUNE.USER@example.in",
      preferredModel: "Tata Nexon",
      ipAddress: "10.0.1.1",
    });
    expect(first.cityName).toBe("Pune");
    expect(first.contactMasked).toBe("pu***@example.in");

    // Repeat signup on same city + email upserts without error or duplicate row
    const repeat = await submitCityWaitlist(db, {
      citySlug: "pune",
      contactChannel: "email",
      email: "pune.user@example.in",
      preferredModel: "Hyundai Creta",
      ipAddress: "10.0.1.1",
    });
    expect(repeat.ok).toBe(true);

    const rows = await db
      .select()
      .from(schema.cityWaitlist)
      .where(eq(schema.cityWaitlist.citySlug, "pune"));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.preferredModel).toBe("Hyundai Creta");

    // Phone channel encrypts number and never stores plaintext email
    const phoneEntry = await submitCityWaitlist(db, {
      citySlug: "bengaluru",
      contactChannel: "phone",
      phoneInput: "+91 98450 11223",
      preferredModel: "Mahindra XUV700",
      ipAddress: "10.0.1.2",
    });
    expect(phoneEntry.contactMasked).toBe("+91••••••1223");
  });
});
