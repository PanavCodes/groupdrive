import { z } from "zod";

const hexKeySchema = z
  .string()
  .regex(/^[0-9a-fA-F]{64}$/, "Must be a 64-char hex string (32 bytes)");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1).default("pglite://./db/.local-pgdata"),
  DATABASE_DIRECT_URL: z.string().optional(),
  NEXT_PUBLIC_SITE_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_SITE_NAME: z.string().min(1).default("GroupDrive"),
  ALLOW_DEV_OTP_BYPASS: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  SESSION_SECRET: z
    .string()
    .min(32)
    .default("dev_only_fallback_secret_change_in_production_64chars_00000000"),
  PHONE_ENCRYPTION_KEY: hexKeySchema.default(
    "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
  ),
  PHONE_HMAC_KEY: hexKeySchema.default(
    "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210"
  ),
  TURNSTILE_SECRET_KEY: z.string().optional(),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().optional(),
  UPSTASH_REDIS_REST_URL: z.string().optional(),
  UPSTASH_REDIS_REST_TOKEN: z.string().optional(),
  WHATSAPP_PROVIDER: z.enum(["console", "meta_cloud"]).default("console"),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_ACCESS_TOKEN: z.string().optional(),
  WHATSAPP_WEBHOOK_SECRET: z.string().optional(),
  SMS_PROVIDER: z.enum(["console", "msg91"]).default("console"),
  MSG91_AUTH_KEY: z.string().optional(),
  MSG91_TEMPLATE_ID: z.string().optional(),
  EMAIL_PROVIDER: z.enum(["console", "resend"]).default("console"),
  RESEND_API_KEY: z.string().optional(),
  TELEPHONY_PROVIDER: z.enum(["mock", "exotel"]).default("mock"),
  EXOTEL_SID: z.string().optional(),
  EXOTEL_TOKEN: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  SENTRY_DSN: z.string().optional(),
  NEXT_PUBLIC_POSTHOG_KEY: z.string().optional(),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

/**
 * Validates and caches runtime environment variables once.
 * Production mode forbids fallback crypto defaults or dev OTP bypass.
 */
export function getEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;

  const parsed = envSchema.parse(process.env);
  if (parsed.NODE_ENV === "production") {
    if (
      parsed.SESSION_SECRET.startsWith("dev_only_") ||
      parsed.PHONE_ENCRYPTION_KEY.startsWith("01234567") ||
      parsed.PHONE_HMAC_KEY.startsWith("fedcba98")
    ) {
      throw new Error("Production build requires real SESSION_SECRET, PHONE_ENCRYPTION_KEY, and PHONE_HMAC_KEY");
    }
    if (parsed.ALLOW_DEV_OTP_BYPASS) {
      throw new Error("ALLOW_DEV_OTP_BYPASS must not be enabled in production");
    }
  }

  const hasGoogleId = Boolean(parsed.GOOGLE_CLIENT_ID?.trim());
  const hasGoogleSecret = Boolean(parsed.GOOGLE_CLIENT_SECRET?.trim());
  if (hasGoogleId !== hasGoogleSecret) {
    throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET must either both be set or both be omitted");
  }

  cachedEnv = parsed;
  return parsed;
}

export function resetEnvCacheForTest(): void {
  cachedEnv = null;
}
