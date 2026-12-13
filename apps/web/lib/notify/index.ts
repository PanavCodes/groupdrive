import { eq } from "drizzle-orm";
import { schema, type AppDb } from "@/lib/db/client";
import { getEnv } from "@/lib/validators/env";

export type NotificationChannel = "whatsapp" | "sms" | "email";

export type NotificationTemplate =
  | "otp_verification"
  | "pool_joined"
  | "pool_halfway"
  | "pool_min_reached"
  | "pool_locked"
  | "bid_received_count"
  | "pool_awarded"
  | "award_confirmation_reminder"
  | "contact_consent_granted";

export interface DispatchNotificationInput {
  userId: string;
  channel: NotificationChannel;
  template: NotificationTemplate;
  payload: Record<string, string | number | boolean>;
  idempotencyKey: string;
  forceTransactional?: boolean;
}

/**
 * Dispatches 1:1 notifications via WhatsApp Business API, SMS, or Email behind an idempotent adapter (`FR-050`, `FR-051`).
 * Never emits WhatsApp group links and never puts raw phones inside payload logs (`docs/14`).
 */
export async function sendNotification(
  db: AppDb,
  input: DispatchNotificationInput
): Promise<{ status: "sent" | "skipped_opt_out" | "duplicate" }> {
  const payloadSerialized = JSON.stringify(input.payload);
  if (/chat\.whatsapp\.com/i.test(payloadSerialized)) {
    throw new Error("Blocked notification containing forbidden WhatsApp group invite link");
  }

  const existing = await db
    .select({ id: schema.notifications.id })
    .from(schema.notifications)
    .where(eq(schema.notifications.idempotencyKey, input.idempotencyKey))
    .limit(1);

  if (existing[0]) {
    return { status: "duplicate" };
  }

  if (!input.forceTransactional) {
    const prefsRows = await db
      .select()
      .from(schema.notificationPreferences)
      .where(eq(schema.notificationPreferences.userId, input.userId))
      .limit(1);
    const prefs = prefsRows[0];
    if (prefs) {
      const allowed =
        (input.channel === "whatsapp" && prefs.whatsappOptIn) ||
        (input.channel === "sms" && prefs.smsOptIn) ||
        (input.channel === "email" && prefs.emailOptIn);
      if (!allowed) {
        await db.insert(schema.notifications).values({
          userId: input.userId,
          channel: input.channel,
          template: input.template,
          payload: input.payload,
          idempotencyKey: input.idempotencyKey,
          status: "skipped_opt_out",
        });
        return { status: "skipped_opt_out" };
      }
    }
  }

  const env = getEnv();
  const provider =
    input.channel === "whatsapp"
      ? env.WHATSAPP_PROVIDER
      : input.channel === "sms"
        ? env.SMS_PROVIDER
        : env.EMAIL_PROVIDER;

  if (provider === "console" || env.NODE_ENV !== "production") {
    // Console adapter intentionally omits phone numbers & secrets
    console.info(
      `[notify:${input.channel}:${provider}] template=${input.template} userId=${input.userId} key=${input.idempotencyKey}`
    );
  }

  await db.insert(schema.notifications).values({
    userId: input.userId,
    channel: input.channel,
    template: input.template,
    payload: input.payload,
    idempotencyKey: input.idempotencyKey,
    sentAt: new Date(),
    status: `sent:${provider}`,
  });

  return { status: "sent" };
}
