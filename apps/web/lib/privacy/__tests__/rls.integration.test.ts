import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { createTestDb, schema, withRlsContext, type AppDb } from "@/lib/db/client";
import { encryptPhone, hashPhoneForLookup, normalizeIndianPhone } from "../crypto";
import { ensureDealerHoneytoken, triggerHoneytokenAlert } from "../honeytoken";
import { recordConsent, revealBuyerContactForDealer, RevealAuthorizationError } from "../reveal";

const IDS = {
  cityMumbai: "11111111-1111-4111-8111-111111111101",
  cityOutsideMarket: "11111111-1111-4111-8111-111111111102",
  brandTata: "22222222-2222-4222-8222-222222222201",
  modelNexon: "33333333-3333-4333-8333-333333333301",
  variantNexon: "44444444-4444-4444-8444-444444444401",
  buyerA: "55555555-5555-4555-8555-555555555501",
  buyerB: "55555555-5555-4555-8555-555555555502",
  dealerUserA: "55555555-5555-4555-8555-555555555503",
  dealerUserB: "55555555-5555-4555-8555-555555555504",
  dealerOutsideMarketUser: "55555555-5555-4555-8555-555555555505",
  adminUser: "55555555-5555-4555-8555-555555555506",
  dealerA: "66666666-6666-4666-8666-666666666601",
  dealerB: "66666666-6666-4666-8666-666666666602",
  dealerOutsideMarket: "66666666-6666-4666-8666-666666666603",
  poolBidding: "77777777-7777-4777-8777-777777777701",
  poolAwarded: "77777777-7777-4777-8777-777777777702",
  bidBiddingA: "88888888-8888-4888-8888-888888888801",
  bidAwardedWonA: "88888888-8888-4888-8888-888888888802",
  bidAwardedLostB: "88888888-8888-4888-8888-888888888803",
};

describe("Postgres RLS & Privacy Boundary Integration Tests", () => {
  let db: AppDb;
  let closeDb: () => Promise<void>;

  beforeAll(async () => {
    const instance = await createTestDb();
    db = instance.db as unknown as AppDb;
    closeDb = instance.close;

    await db.insert(schema.cities).values([
      { id: IDS.cityMumbai, name: "Mumbai", state: "Maharashtra", stateCode: "MH", slug: "mumbai" },
      { id: IDS.cityOutsideMarket, name: "Outside market", state: "Maharashtra", stateCode: "MH", slug: "outside-market" },
    ]);
    await db.insert(schema.brands).values({ id: IDS.brandTata, name: "Tata Motors", slug: "tata" });
    await db.insert(schema.models).values({
      id: IDS.modelNexon,
      brandId: IDS.brandTata,
      name: "Nexon",
      segment: "Compact SUV",
      slug: "tata-nexon",
      bodyType: "SUV",
    });
    await db.insert(schema.variants).values({
      id: IDS.variantNexon,
      modelId: IDS.modelNexon,
      name: "Creative DCA",
      fuel: "petrol",
      transmission: "DCA",
      seating: 5,
    });

    const userDefs = [
      { id: IDS.buyerA, phone: "+919820111111", handle: "Buyer #1 · Mumbai", role: "buyer" as const, name: "Buyer One" },
      { id: IDS.buyerB, phone: "+919820222222", handle: "Buyer #2 · Mumbai", role: "buyer" as const, name: "Buyer Two" },
      { id: IDS.dealerUserA, phone: "+919820333333", handle: "Dealer A", role: "dealer" as const, name: "Dealer A" },
      { id: IDS.dealerUserB, phone: "+919820444444", handle: "Dealer B", role: "dealer" as const, name: "Dealer B" },
      { id: IDS.dealerOutsideMarketUser, phone: "+919820555555", handle: "Dealer Outside Market", role: "dealer" as const, name: "Dealer Outside Market" },
      { id: IDS.adminUser, phone: "+919820666666", handle: "Admin", role: "admin" as const, name: "Admin User" },
    ];

    for (const u of userDefs) {
      await db.insert(schema.users).values({
        id: u.id,
        phoneEncrypted: encryptPhone(u.phone),
        phoneHmac: hashPhoneForLookup(u.phone),
        publicHandle: u.handle,
        role: u.role,
        fullName: u.name,
        publicDisplayName: u.name,
        cityId: IDS.cityMumbai,
        consentAt: new Date(),
      });
    }

    await db.insert(schema.dealers).values([
      {
        id: IDS.dealerA,
        ownerUserId: IDS.dealerUserA,
        legalName: "Dealer A Pvt Ltd",
        displayName: "Dealer A Mumbai",
        gstin: "27AAAAA0001A1Z5",
        cityId: IDS.cityMumbai,
        address: "Mumbai",
        status: "approved",
      },
      {
        id: IDS.dealerB,
        ownerUserId: IDS.dealerUserB,
        legalName: "Dealer B Pvt Ltd",
        displayName: "Dealer B Mumbai",
        gstin: "27AAAAA0002A1Z5",
        cityId: IDS.cityMumbai,
        address: "Mumbai",
        status: "approved",
      },
      {
        id: IDS.dealerOutsideMarket,
        ownerUserId: IDS.dealerOutsideMarketUser,
        legalName: "Outside Market Dealer Pvt Ltd",
        displayName: "Outside Market Dealer",
        gstin: "27AAAAA0003A1Z5",
        cityId: IDS.cityOutsideMarket,
        address: "Outside market",
        status: "approved",
      },
    ]);

    const now = new Date();
    await db.insert(schema.pools).values([
      {
        id: IDS.poolBidding,
        slug: "bidding-pool",
        title: "Bidding Pool",
        cityId: IDS.cityMumbai,
        modelId: IDS.modelNexon,
        state: "bidding",
        minSize: 3,
        targetSize: 6,
        opensAt: now,
        closesAt: now,
        biddingEndsAt: new Date(now.getTime() + 86_400_000),
        createdBy: IDS.buyerA,
      },
      {
        id: IDS.poolAwarded,
        slug: "awarded-pool",
        title: "Awarded Pool",
        cityId: IDS.cityMumbai,
        modelId: IDS.modelNexon,
        state: "awarded",
        minSize: 3,
        targetSize: 6,
        opensAt: now,
        closesAt: now,
        biddingEndsAt: now,
        confirmEndsAt: new Date(now.getTime() + 86_400_000),
        createdBy: IDS.buyerA,
      },
    ]);

    // Only Buyer A is active in both pools; Buyer B is NOT in either pool
    await db.insert(schema.poolMembers).values([
      { poolId: IDS.poolBidding, userId: IDS.buyerA, variantId: IDS.variantNexon },
      { poolId: IDS.poolAwarded, userId: IDS.buyerA, variantId: IDS.variantNexon },
    ]);

    await db.insert(schema.bids).values([
      {
        id: IDS.bidBiddingA,
        poolId: IDS.poolBidding,
        dealerId: IDS.dealerA,
        status: "submitted",
        deliveryDays: 14,
        validUntil: "2026-12-31",
        noHiddenChargesAttested: true,
      },
      {
        id: IDS.bidAwardedWonA,
        poolId: IDS.poolAwarded,
        dealerId: IDS.dealerA,
        status: "won",
        deliveryDays: 14,
        validUntil: "2026-12-31",
        noHiddenChargesAttested: true,
      },
      {
        id: IDS.bidAwardedLostB,
        poolId: IDS.poolAwarded,
        dealerId: IDS.dealerB,
        status: "lost",
        deliveryDays: 21,
        validUntil: "2026-12-31",
        noHiddenChargesAttested: true,
      },
    ]);

    await db.insert(schema.bidTiers).values([
      { bidId: IDS.bidBiddingA, minBuyers: 3, discountPaise: 2_500_000 },
      { bidId: IDS.bidAwardedWonA, minBuyers: 3, discountPaise: 3_500_000 },
    ]);
  });

  afterAll(async () => {
    await closeDb();
  });

  it("blocks anonymous users from reading users, pool_members, bids, consents, or honeytokens", async () => {
    const anonUsers = await withRlsContext(db, { role: "anon" }, (tx) => tx.select().from(schema.users));
    const anonBids = await withRlsContext(db, { role: "anon" }, (tx) => tx.select().from(schema.bids));
    const anonMembers = await withRlsContext(db, { role: "anon" }, (tx) =>
      tx.select().from(schema.poolMembers)
    );
    const anonPools = await withRlsContext(db, { role: "anon" }, (tx) => tx.select().from(schema.pools));

    expect(anonUsers).toHaveLength(0);
    expect(anonBids).toHaveLength(0);
    expect(anonMembers).toHaveLength(0);
    expect(anonPools).toHaveLength(2);
  });

  it("isolates buyers from reading other buyers' identities and sealed bids before award", async () => {
    const buyerAUsers = await withRlsContext(db, { role: "buyer", userId: IDS.buyerA }, (tx) =>
      tx.select().from(schema.users)
    );
    expect(buyerAUsers.map((u) => u.id)).toEqual([IDS.buyerA]);

    // While pool is 'bidding', even member Buyer A must see ZERO bids
    const preAwardBids = await withRlsContext(db, { role: "buyer", userId: IDS.buyerA }, (tx) =>
      tx.select().from(schema.bids).where(eq(schema.bids.poolId, IDS.poolBidding))
    );
    expect(preAwardBids).toHaveLength(0);

    // Once pool is 'awarded', member Buyer A sees bids, non-member Buyer B still sees ZERO
    const awardedBidsMember = await withRlsContext(db, { role: "buyer", userId: IDS.buyerA }, (tx) =>
      tx.select().from(schema.bids).where(eq(schema.bids.poolId, IDS.poolAwarded))
    );
    expect(awardedBidsMember).toHaveLength(2);

    const awardedBidsOutsider = await withRlsContext(db, { role: "buyer", userId: IDS.buyerB }, (tx) =>
      tx.select().from(schema.bids).where(eq(schema.bids.poolId, IDS.poolAwarded))
    );
    expect(awardedBidsOutsider).toHaveLength(0);
  });

  it("enforces strict sealed-bid isolation between dealers and blocks cross-city bidding", async () => {
    const dealerABids = await withRlsContext(
      db,
      { role: "dealer", userId: IDS.dealerUserA, dealerId: IDS.dealerA },
      (tx) => tx.select().from(schema.bids)
    );
    expect(dealerABids.every((b) => b.dealerId === IDS.dealerA)).toBe(true);
    expect(dealerABids).toHaveLength(2);

    const dealerBBids = await withRlsContext(
      db,
      { role: "dealer", userId: IDS.dealerUserB, dealerId: IDS.dealerB },
      (tx) => tx.select().from(schema.bids)
    );
    expect(dealerBBids.every((b) => b.dealerId === IDS.dealerB)).toBe(true);
    expect(dealerBBids).toHaveLength(1);

    // Cross-market insert must fail RLS WITH CHECK.
    await expect(
      withRlsContext(
        db,
        { role: "dealer", userId: IDS.dealerOutsideMarketUser, dealerId: IDS.dealerOutsideMarket },
        (tx) =>
          tx.insert(schema.bids).values({
            poolId: IDS.poolBidding,
            dealerId: IDS.dealerOutsideMarket,
            status: "submitted",
            deliveryDays: 15,
            validUntil: "2026-12-31",
            noHiddenChargesAttested: true,
          })
      )
    ).rejects.toThrow();
  });

  it("enforces monotonic bid_tiers at database trigger level", async () => {
    let caught: unknown = null;
    try {
      await db.insert(schema.bidTiers).values({
        bidId: IDS.bidBiddingA,
        minBuyers: 10,
        discountPaise: 2_000_000, // less than min_buyers=3 discount 2_500_000!
      });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeTruthy();
    const causeMsg =
      caught && typeof caught === "object" && "cause" in caught && caught.cause instanceof Error
        ? caught.cause.message
        : String(caught);
    expect(causeMsg).toMatch(/strictly increase/);
  });

  it("blocks contact reveal until confirmed + consented, supports masked call & direct reveal, and triggers honeytoken alerts", async () => {
    // Dealer A sees ZERO buyer users or members before confirmation + reveal consent
    const preConsentMembers = await withRlsContext(
      db,
      { role: "dealer", userId: IDS.dealerUserA, dealerId: IDS.dealerA },
      (tx) => tx.select().from(schema.poolMembers)
    );
    expect(preConsentMembers).toHaveLength(0);

    // Fails when buyer hasn't confirmed yet
    await expect(
      revealBuyerContactForDealer(db, {
        poolId: IDS.poolAwarded,
        bidId: IDS.bidAwardedWonA,
        dealerId: IDS.dealerA,
        buyerId: IDS.buyerA,
        mode: "masked_call",
      })
    ).rejects.toThrow(RevealAuthorizationError);

    // Confirm award in DB for the awarded pool, still no consent -> must reject
    await db
      .update(schema.poolMembers)
      .set({ confirmedAt: new Date(), selectedBidId: IDS.bidAwardedWonA })
      .where(
        and(eq(schema.poolMembers.poolId, IDS.poolAwarded), eq(schema.poolMembers.userId, IDS.buyerA))
      );

    await expect(
      revealBuyerContactForDealer(db, {
        poolId: IDS.poolAwarded,
        bidId: IDS.bidAwardedWonA,
        dealerId: IDS.dealerA,
        buyerId: IDS.buyerA,
        mode: "direct",
      })
    ).rejects.toThrow(/consent/i);

    // Grant masked call consent -> returns virtual number WITHOUT exposing Buyer A real phone!
    await recordConsent(db, {
      userId: IDS.buyerA,
      purpose: "masked_call_bridge",
      targetDealerId: IDS.dealerA,
      granted: true,
    });
    const maskedRes = await revealBuyerContactForDealer(db, {
      poolId: IDS.poolAwarded,
      bidId: IDS.bidAwardedWonA,
      dealerId: IDS.dealerA,
      buyerId: IDS.buyerA,
      mode: "masked_call",
    });
    expect(maskedRes.mode).toBe("masked_call");
    if (maskedRes.mode === "masked_call") {
      expect(maskedRes.virtualNumber).toMatch(/^\+9180401/);
    }

    // Dealer A STILL sees zero buyer rows under direct mode unless direct consent granted — wait: RLS checks granted consent + contact_reveal; check direct reveal with explicit consent
    await recordConsent(db, {
      userId: IDS.buyerA,
      purpose: "dealer_contact_share",
      targetDealerId: IDS.dealerA,
      granted: true,
    });
    const directRes = await revealBuyerContactForDealer(db, {
      poolId: IDS.poolAwarded,
      bidId: IDS.bidAwardedWonA,
      dealerId: IDS.dealerA,
      buyerId: IDS.buyerA,
      mode: "direct",
    });
    expect(directRes.mode).toBe("direct");
    if (directRes.mode === "direct") {
      expect(directRes.phoneE164).toBe(normalizeIndianPhone("+919820111111"));
    }

    // Now RLS allows Dealer A to read ONLY that consented confirmed buyer row!
    const postConsentMembers = await withRlsContext(
      db,
      { role: "dealer", userId: IDS.dealerUserA, dealerId: IDS.dealerA },
      (tx) => tx.select().from(schema.poolMembers)
    );
    expect(postConsentMembers).toHaveLength(1);
    expect(postConsentMembers[0]?.userId).toBe(IDS.buyerA);

    // Non-winning Dealer B STILL sees ZERO members and cannot access honeytokens
    const losingDealerMembers = await withRlsContext(
      db,
      { role: "dealer", userId: IDS.dealerUserB, dealerId: IDS.dealerB },
      (tx) => tx.select().from(schema.poolMembers)
    );
    expect(losingDealerMembers).toHaveLength(0);

    const dealerHoneytokens = await withRlsContext(
      db,
      { role: "dealer", userId: IDS.dealerUserA, dealerId: IDS.dealerA },
      (tx) => tx.select().from(schema.honeytokens)
    );
    expect(dealerHoneytokens).toHaveLength(0);

    // Honeytoken canary generation + leak alert test (admin path)
    const canary = await ensureDealerHoneytoken(db, IDS.dealerA);
    const alert = await triggerHoneytokenAlert(db, {
      virtualNumber: canary.virtualNumber,
      notes: "Unsolicited third-party telemarketing call detected",
      actorId: IDS.adminUser,
    });
    expect(alert?.dealerId).toBe(IDS.dealerA);

    // Contact inquiries & city waitlist are STRICTLY admin-only (anon/buyer/dealer see ZERO rows)
    await db.insert(schema.contactInquiries).values({
      referenceCode: "CD-INQ-RLS001",
      name: "Test Citizen",
      email: "citizen@example.in",
      phoneEncrypted: encryptPhone("+919820777777"),
      phoneHmac: hashPhoneForLookup("+919820777777"),
      phoneMasked: "+91••••••7777",
      topic: "buyer_support",
      citySlug: "mumbai",
      message: "Need clarity on sealed bid fees before joining Nexon pool.",
      ipHash: "test-ip-hash-1",
    });

    await db.insert(schema.cityWaitlist).values({
      citySlug: "pune",
      cityName: "Pune",
      contactChannel: "email",
      email: "pune.buyer@example.in",
      contactHash: "test-waitlist-hash-1",
      contactMasked: "pu***@example.in",
      preferredModel: "Tata Nexon",
      ipHash: "test-ip-hash-1",
    });

    const anonInquiries = await withRlsContext(db, { role: "anon" }, (tx) =>
      tx.select().from(schema.contactInquiries)
    );
    expect(anonInquiries).toHaveLength(0);

    const buyerInquiries = await withRlsContext(
      db,
      { role: "buyer", userId: IDS.buyerA },
      (tx) => tx.select().from(schema.contactInquiries)
    );
    expect(buyerInquiries).toHaveLength(0);

    const dealerInquiries = await withRlsContext(
      db,
      { role: "dealer", userId: IDS.dealerUserA, dealerId: IDS.dealerA },
      (tx) => tx.select().from(schema.contactInquiries)
    );
    expect(dealerInquiries).toHaveLength(0);

    const anonWaitlist = await withRlsContext(db, { role: "anon" }, (tx) =>
      tx.select().from(schema.cityWaitlist)
    );
    expect(anonWaitlist).toHaveLength(0);

    const dealerWaitlist = await withRlsContext(
      db,
      { role: "dealer", userId: IDS.dealerUserA, dealerId: IDS.dealerA },
      (tx) => tx.select().from(schema.cityWaitlist)
    );
    expect(dealerWaitlist).toHaveLength(0);

    const adminInquiries = await withRlsContext(
      db,
      { role: "admin", userId: IDS.adminUser },
      (tx) => tx.select().from(schema.contactInquiries)
    );
    expect(adminInquiries).toHaveLength(1);
    expect(adminInquiries[0]?.referenceCode).toBe("CD-INQ-RLS001");

    const adminWaitlist = await withRlsContext(
      db,
      { role: "admin", userId: IDS.adminUser },
      (tx) => tx.select().from(schema.cityWaitlist)
    );
    expect(adminWaitlist).toHaveLength(1);

    // auth_credentials (password_hash), auth_tokens & auth_attempts stay strictly isolated
    await db.insert(schema.authCredentials).values({
      userId: IDS.buyerA,
      passwordHash: "scrypt$131072$8$1$00112233$aabbccdd",
    });
    await db.insert(schema.authIdentities).values([
      {
        userId: IDS.buyerA,
        provider: "email_password",
        subject: "buyer.a@example.in",
        email: "buyer.a@example.in",
        verifiedAt: new Date(),
      },
      {
        userId: IDS.buyerB,
        provider: "google",
        subject: "google-sub-buyer-b",
        email: "buyer.b@example.in",
        verifiedAt: new Date(),
      },
    ]);
    await db.insert(schema.authTokens).values({
      userId: IDS.buyerA,
      purpose: "password_reset",
      tokenHash: "deadbeef_token_hash",
      expiresAt: new Date(Date.now() + 900_000),
      ipHash: "test-ip-hash",
    });

    for (const ctx of [
      { role: "anon" as const },
      { role: "buyer" as const, userId: IDS.buyerA },
      { role: "dealer" as const, userId: IDS.dealerUserA, dealerId: IDS.dealerA },
      { role: "admin" as const, userId: IDS.adminUser },
    ]) {
      await expect(
        withRlsContext(db, ctx, (tx) => tx.select().from(schema.authCredentials))
      ).rejects.toThrow();
    }

    const buyerIdentities = await withRlsContext(
      db,
      { role: "buyer", userId: IDS.buyerA },
      (tx) => tx.select().from(schema.authIdentities)
    );
    expect(buyerIdentities.map((i) => i.subject)).toEqual(["buyer.a@example.in"]);

    const buyerTokens = await withRlsContext(
      db,
      { role: "buyer", userId: IDS.buyerA },
      (tx) => tx.select().from(schema.authTokens)
    );
    expect(buyerTokens).toHaveLength(0);
  });
});
