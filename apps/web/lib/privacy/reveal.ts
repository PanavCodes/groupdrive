import { and, desc, eq, gte, isNotNull, isNull, sql } from "drizzle-orm";
import { schema, type AppDb } from "@/lib/db/client";
import { decryptPhoneCiphertext } from "./crypto";
import { getTelephonyAdapter } from "@/lib/telephony/masked-call";

const DEALER_REVEAL_HOURLY_LIMIT = 25;
const AWARDED_STATES = new Set(["awarded", "booking", "fulfilled"]);

export class RevealAuthorizationError extends Error {
  readonly code:
    | "POOL_NOT_AWARDED"
    | "BID_NOT_AWARDED"
    | "BUYER_NOT_CONFIRMED"
    | "CONSENT_REQUIRED"
    | "REVEAL_RATE_LIMITED"
    | "BUYER_NOT_FOUND";

  constructor(code: RevealAuthorizationError["code"], message: string) {
    super(message);
    this.name = "RevealAuthorizationError";
    this.code = code;
  }
}

export interface GrantConsentInput {
  userId: string;
  purpose:
    | "dpdp_signup"
    | "phone_link_otp"
    | "dealer_contact_share"
    | "masked_call_bridge"
    | "whatsapp_updates";
  targetDealerId?: string | null;
  policyVersion?: string;
  granted: boolean;
  ipHash?: string | null;
}

/**
 * Records an immutable consent or withdrawal ledger row (`FR-085`).
 */
export async function recordConsent(db: AppDb, input: GrantConsentInput): Promise<{ id: string }> {
  const [created] = await db
    .insert(schema.consents)
    .values({
      userId: input.userId,
      purpose: input.purpose,
      targetDealerId: input.targetDealerId ?? null,
      policyVersion: input.policyVersion ?? "2026-12-v1",
      granted: input.granted,
      ipHash: input.ipHash ?? null,
    })
    .returning({ id: schema.consents.id });

  if (!created) {
    throw new Error("Failed to persist consent record");
  }
  return created;
}

export interface RevealBuyerContactInput {
  poolId: string;
  bidId: string;
  dealerId: string;
  buyerId: string;
  mode: "masked_call" | "direct";
}

export type RevealBuyerContactResult =
  | {
      mode: "masked_call";
      revealId: number;
      callSessionId: string;
      virtualNumber: string;
      buyerDisplayName: string;
    }
  | {
      mode: "direct";
      revealId: number;
      phoneE164: string;
      buyerDisplayName: string;
    };

/**
 * THE ONLY sanctioned code path capable of decrypting a buyer phone or initiating a dealer-buyer call (`docs/14` & `FR-081`).
 * Requires:
 *  1. Pool is awarded/booking/fulfilled.
 *  2. Bid belongs to `dealerId` & `poolId` and has status `'won'`.
 *  3. Buyer explicitly confirmed award (`confirmed_at IS NOT NULL`) selecting that bid.
 *  4. Buyer has an active un-withdrawn `consents` grant for `targetDealerId`.
 *  5. Dealer has not exceeded hourly contact-reveal cap (`FR-083`).
 */
export async function revealBuyerContactForDealer(
  db: AppDb,
  input: RevealBuyerContactInput
): Promise<RevealBuyerContactResult> {
  const poolRows = await db
    .select({ id: schema.pools.id, state: schema.pools.state })
    .from(schema.pools)
    .where(eq(schema.pools.id, input.poolId))
    .limit(1);

  const pool = poolRows[0];
  if (!pool || !AWARDED_STATES.has(pool.state)) {
    throw new RevealAuthorizationError(
      "POOL_NOT_AWARDED",
      "Buyer contact cannot be unlocked before the pool reaches awarded state"
    );
  }

  const bidRows = await db
    .select({ id: schema.bids.id, status: schema.bids.status })
    .from(schema.bids)
    .where(
      and(
        eq(schema.bids.id, input.bidId),
        eq(schema.bids.poolId, input.poolId),
        eq(schema.bids.dealerId, input.dealerId)
      )
    )
    .limit(1);

  if (!bidRows[0] || bidRows[0].status !== "won") {
    throw new RevealAuthorizationError(
      "BID_NOT_AWARDED",
      "Only the dealer holding the awarded winning bid can request buyer contact"
    );
  }

  const memberRows = await db
    .select({
      confirmedAt: schema.poolMembers.confirmedAt,
      selectedBidId: schema.poolMembers.selectedBidId,
    })
    .from(schema.poolMembers)
    .where(
      and(
        eq(schema.poolMembers.poolId, input.poolId),
        eq(schema.poolMembers.userId, input.buyerId),
        isNull(schema.poolMembers.leftAt),
        isNotNull(schema.poolMembers.confirmedAt)
      )
    )
    .limit(1);

  if (!memberRows[0] || memberRows[0].selectedBidId !== input.bidId) {
    throw new RevealAuthorizationError(
      "BUYER_NOT_CONFIRMED",
      "Buyer has not confirmed this dealership award"
    );
  }

  const requiredPurpose =
    input.mode === "direct" ? "dealer_contact_share" : "masked_call_bridge";

  const latestConsentRows = await db
    .select({ id: schema.consents.id, granted: schema.consents.granted })
    .from(schema.consents)
    .where(
      and(
        eq(schema.consents.userId, input.buyerId),
        eq(schema.consents.targetDealerId, input.dealerId),
        eq(schema.consents.purpose, requiredPurpose)
      )
    )
    .orderBy(desc(schema.consents.at))
    .limit(1);

  const fallbackMaskedConsent =
    input.mode === "masked_call" && !latestConsentRows[0]
      ? await db
          .select({ id: schema.consents.id, granted: schema.consents.granted })
          .from(schema.consents)
          .where(
            and(
              eq(schema.consents.userId, input.buyerId),
              eq(schema.consents.targetDealerId, input.dealerId),
              eq(schema.consents.purpose, "dealer_contact_share")
            )
          )
          .orderBy(desc(schema.consents.at))
          .limit(1)
      : latestConsentRows;

  const consent = fallbackMaskedConsent[0];
  if (!consent || !consent.granted) {
    throw new RevealAuthorizationError(
      "CONSENT_REQUIRED",
      "Explicit buyer consent is required for this dealer before contact reveal"
    );
  }

  const oneHourAgo = new Date(Date.now() - 3_600_000);
  return db.transaction(async (tx) => {
    const countRows = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.contactReveals)
      .where(
        and(
          eq(schema.contactReveals.dealerId, input.dealerId),
          gte(schema.contactReveals.at, oneHourAgo)
        )
      );

    if ((countRows[0]?.count ?? 0) >= DEALER_REVEAL_HOURLY_LIMIT) {
      throw new RevealAuthorizationError(
        "REVEAL_RATE_LIMITED",
        "Hourly contact reveal rate limit reached for this dealership"
      );
    }

    const buyerRows = await tx
      .select({
        phoneEncrypted: schema.users.phoneEncrypted,
        publicDisplayName: schema.users.publicDisplayName,
        deletedAt: schema.users.deletedAt,
      })
      .from(schema.users)
      .where(eq(schema.users.id, input.buyerId))
      .limit(1);

    const buyer = buyerRows[0];
    if (!buyer || buyer.deletedAt || !buyer.phoneEncrypted) {
      throw new RevealAuthorizationError("BUYER_NOT_FOUND", "Buyer profile unavailable");
    }

    const buyerPhoneE164 = decryptPhoneCiphertext(buyer.phoneEncrypted);

    const [revealRow] = await tx
      .insert(schema.contactReveals)
      .values({
        poolId: input.poolId,
        bidId: input.bidId,
        dealerId: input.dealerId,
        buyerId: input.buyerId,
        mode: input.mode,
        consentId: consent.id,
      })
      .returning({ id: schema.contactReveals.id });

    if (!revealRow) {
      throw new Error("Failed to audit contact reveal");
    }

    await tx.insert(schema.auditLog).values({
      actorId: input.dealerId,
      action: `contact_reveal_${input.mode}`,
      entity: "contact_reveal",
      entityId: String(revealRow.id),
      diff: { poolId: input.poolId, buyerId: input.buyerId, mode: input.mode },
    });

    if (input.mode === "masked_call") {
      const adapter = getTelephonyAdapter();
      const bridge = await adapter.provisionBridge({
        revealId: revealRow.id,
        dealerId: input.dealerId,
        buyerPhoneE164,
      });
      const [sessionRow] = await tx
        .insert(schema.callSessions)
        .values({
          revealId: revealRow.id,
          virtualNumber: bridge.virtualNumber,
          providerRef: bridge.providerRef,
        })
        .returning({ id: schema.callSessions.id });

      return {
        mode: "masked_call" as const,
        revealId: revealRow.id,
        callSessionId: sessionRow?.id ?? "pending",
        virtualNumber: bridge.virtualNumber,
        buyerDisplayName: buyer.publicDisplayName,
      };
    }

    return {
      mode: "direct" as const,
      revealId: revealRow.id,
      phoneE164: buyerPhoneE164,
      buyerDisplayName: buyer.publicDisplayName,
    };
  });
}
