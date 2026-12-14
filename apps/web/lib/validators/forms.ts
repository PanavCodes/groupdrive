import { z } from "zod";
import { LAUNCH_MARKET_CITY_SLUG } from "@/lib/market";

const PHONE_REGEX_IN_TEXT = /(?:\+?91[\s-]*)?[6-9]\d{4}[\s-]?\d{5}/;
const COMPACT_PHONE_IN_TEXT = /(?:^|[^\d])(?:\+?91)?[6-9]\d{9}(?!\d)/;
const WHATSAPP_GROUP_LINK_REGEX = /chat\.whatsapp\.com/i;

export const safeUserTextSchema = z
  .string()
  .trim()
  .min(3)
  .max(1000)
  .refine(
    (val) =>
      !PHONE_REGEX_IN_TEXT.test(val) &&
      !COMPACT_PHONE_IN_TEXT.test(val.replace(/[\s.\-_()]+/g, "")),
    {
      message: "Do not share phone numbers here — private contact stays protected inside GroupDrive Q&A.",
    }
  )
  .refine((val) => !WHATSAPP_GROUP_LINK_REGEX.test(val), {
    message: "External WhatsApp group links are forbidden on GroupDrive to prevent number harvesting.",
  });

export const otpRequestSchema = z.object({
  phoneInput: z.string().trim().min(10, "Enter a valid 10-digit +91 mobile number"),
  dpdpConsent: z.literal(true, {
    message: "DPDP data processing consent is required to continue",
  }),
  turnstileToken: z.string().optional(),
});

export const otpVerifySchema = z.object({
  phoneInput: z.string().trim().min(10),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP code"),
  fullName: z.string().trim().min(2, "Enter your full name").max(80).optional(),
  citySlug: z.literal(LAUNCH_MARKET_CITY_SLUG).optional(),
  email: z.string().trim().email("Enter a valid email address").optional().or(z.literal("")),
});

export const joinPoolSchema = z.object({
  poolId: z.string().uuid(),
  variantId: z.string().uuid(),
  colorPref: z.string().trim().max(40).optional(),
  wantsExchange: z.boolean().default(false),
  wantsFinanceQuote: z.boolean().default(false),
  referralCode: z.string().trim().max(32).optional(),
});

export const createPoolSchema = z.object({
  citySlug: z.literal(LAUNCH_MARKET_CITY_SLUG),
  modelId: z.string().uuid(),
  variantId: z.string().uuid(),
  cycleTag: z.enum(["14-Day Standard", "Month-End Target Window"]).default("14-Day Standard"),
  closesInDays: z.number().int().min(7).max(21).default(14),
});

export const poolQuestionSchema = z.object({
  poolId: z.string().uuid(),
  body: safeUserTextSchema,
});

export const confirmAwardSchema = z.object({
  poolId: z.string().uuid(),
  bidId: z.string().uuid(),
  shareMode: z.enum(["masked_call", "direct"]).default("masked_call"),
  grantContactConsent: z.literal(true, {
    message: "Explicit per-dealer consent is required before confirming your booking award",
  }),
});

export const dealerApplySchema = z.object({
  legalName: z.string().trim().min(3).max(120),
  displayName: z.string().trim().min(3).max(80),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Enter a valid 15-char Indian GSTIN"),
  citySlug: z.literal(LAUNCH_MARKET_CITY_SLUG),
  address: z.string().trim().min(10).max(240),
  brandIds: z.array(z.string().uuid()).min(1, "Select at least one OEM brand you represent"),
  authDocFilename: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9._-]+\.(pdf|png|jpg|jpeg)$/i, "Upload PDF, PNG, or JPG authorisation document")
    .refine((v) => !v.includes(".."), "Invalid document filename"),
});

export const submitBidSchema = z.object({
  poolId: z.string().uuid(),
  variantId: z.string().uuid(),
  deliveryDays: z.number().int().min(1).max(180),
  validUntil: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  terms: z.string().trim().min(10).max(1000),
  noHiddenChargesAttested: z.literal(true, {
    message: "You must attest that no undisclosed mandatory charges apply",
  }),
  exShowroomRupees: z.number().int().positive(),
  rtoRupees: z.number().int().min(0),
  insuranceRupees: z.number().int().min(0),
  tcsRupees: z.number().int().min(0),
  handlingRupees: z.number().int().min(0),
  fastagRupees: z.number().int().min(0),
  freebiesValueRupees: z.number().int().min(0).default(0),
  freebiesLabel: z.string().trim().max(120).optional(),
  optionalWarrantyRupees: z.number().int().min(0).default(0),
  tiers: z
    .array(
      z.object({
        minBuyers: z.number().int().min(1),
        discountRupees: z.number().int().min(0),
      })
    )
    .min(1),
});

export const notificationPrefsSchema = z.object({
  whatsappOptIn: z.boolean(),
  smsOptIn: z.boolean(),
  emailOptIn: z.boolean(),
});

export const deletionRequestSchema = z.object({
  requestType: z.enum(["export", "delete"]),
  notes: z.string().trim().max(300).optional(),
});

export const adminRankingWeightsSchema = z
  .object({
    price: z.number().int().min(0).max(100),
    delivery: z.number().int().min(0).max(100),
    rating: z.number().int().min(0).max(100),
    freebies: z.number().int().min(0).max(100),
  })
  .refine((w) => w.price + w.delivery + w.rating + w.freebies > 0, {
    message: "At least one ranking weight must be positive",
  });

export const CONTACT_INQUIRY_TOPICS = [
  "buyer_support",
  "dealer_partnership",
  "pool_question",
  "grievance",
  "press",
] as const;

export const CONTACT_INQUIRY_STATUSES = ["open", "in_review", "resolved", "spam"] as const;

export const contactInquirySchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().email("Enter a valid email address").max(120),
  phoneInput: z.string().trim().max(20).optional().or(z.literal("")),
  topic: z.enum(CONTACT_INQUIRY_TOPICS),
  citySlug: z.string().trim().min(2).max(40).default("mumbai"),
  message: z
    .string()
    .trim()
    .min(10, "Tell us a little more (at least 10 characters)")
    .max(1500)
    .refine((val) => !WHATSAPP_GROUP_LINK_REGEX.test(val), {
      message: "External WhatsApp group links are not permitted on GroupDrive.",
    }),
  dpdpConsent: z.literal(true, {
    message: "Please acknowledge our privacy notice before sending",
  }),
  turnstileToken: z.string().optional(),
});

export const cityWaitlistSchema = z
  .object({
    citySlug: z.enum(["pune", "delhi-ncr", "ahmedabad", "bengaluru", "hyderabad"]),
    contactChannel: z.enum(["email", "phone"]),
    email: z.string().trim().email("Enter a valid email address").max(120).optional().or(z.literal("")),
    phoneInput: z.string().trim().max(20).optional().or(z.literal("")),
    preferredModel: z.string().trim().max(80).optional().or(z.literal("")),
    dpdpConsent: z.literal(true, {
      message: "Consent is required before saving launch alerts",
    }),
    turnstileToken: z.string().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.contactChannel === "email" && (!val.email || val.email.trim().length < 5)) {
      ctx.addIssue({
        code: "custom",
        path: ["email"],
        message: "Enter a valid email address",
      });
    }
    if (val.contactChannel === "phone" && (!val.phoneInput || val.phoneInput.trim().length < 10)) {
      ctx.addIssue({
        code: "custom",
        path: ["phoneInput"],
        message: "Enter a valid 10-digit +91 mobile number",
      });
    }
  });

export const passwordPolicySchema = z
  .string()
  .min(10, "Password must be at least 10 characters")
  .max(128, "Password cannot exceed 128 characters")
  .refine(
    (value) => /[A-Za-z]/.test(value) && /\d/.test(value),
    "Include at least one letter and one number"
  );

export const passwordRegisterSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(80),
  email: z.string().trim().email("Enter a valid email address").max(160),
  password: passwordPolicySchema,
  citySlug: z.literal(LAUNCH_MARKET_CITY_SLUG).default(LAUNCH_MARKET_CITY_SLUG),
  dpdpConsent: z.literal(true, {
    message: "DPDP data processing consent is required to continue",
  }),
  turnstileToken: z.string().optional(),
});

export const verifyEmailTokenSchema = z.object({
  token: z.string().trim().min(16, "Invalid verification token").max(256),
});

export const passwordLoginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Enter your email address or +91 mobile number")
    .max(160),
  password: z.string().min(1, "Enter your password").max(128),
  turnstileToken: z.string().optional(),
});

export const passwordForgotSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(160),
  turnstileToken: z.string().optional(),
});

export const passwordResetSchema = z.object({
  token: z.string().trim().min(16, "Invalid or expired reset token").max(256),
  newPassword: passwordPolicySchema,
});

export const passwordSetSchema = z.object({
  currentPassword: z.string().min(1).max(128).optional(),
  newPassword: passwordPolicySchema,
});

export const linkPhoneOtpSchema = z.object({
  phoneInput: z.string().trim().min(10, "Enter a valid 10-digit +91 mobile number"),
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP code"),
});

export const resendEmailVerifySchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(160),
  turnstileToken: z.string().optional(),
});

export const reauthLinkSchema = z.discriminatedUnion("method", [
  z.object({
    method: z.literal("password"),
    currentPassword: z.string().min(1, "Enter your current password").max(128),
  }),
  z.object({
    method: z.literal("otp"),
    phoneInput: z.string().trim().min(10, "Enter your linked 10-digit +91 mobile number"),
    code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP code"),
  }),
]);


