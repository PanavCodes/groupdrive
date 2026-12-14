import {
  bigint,
  bigserial,
  boolean,
  check,
  date,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const userRoleEnum = pgEnum("user_role", ["buyer", "dealer", "admin"]);
export const poolStateEnum = pgEnum("pool_state", [
  "draft",
  "open",
  "locked",
  "bidding",
  "awarded",
  "booking",
  "fulfilled",
  "cancelled",
  "expired",
]);
export const dealerStatusEnum = pgEnum("dealer_status", [
  "pending",
  "approved",
  "rejected",
  "suspended",
]);
export const bidStatusEnum = pgEnum("bid_status", [
  "submitted",
  "withdrawn",
  "won",
  "lost",
]);

export const cities = pgTable("cities", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  state: text("state").notNull(),
  stateCode: text("state_code").notNull(),
  slug: text("slug").notNull().unique(),
});

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  phoneEncrypted: text("phone_encrypted"),
  phoneHmac: text("phone_hmac").unique(),
  publicHandle: text("public_handle").notNull(),
  role: userRoleEnum("role").notNull().default("buyer"),
  fullName: text("full_name").notNull(),
  publicDisplayName: text("public_display_name").notNull(),
  email: text("email"),
  emailVerified: boolean("email_verified").notNull().default(false),
  cityId: uuid("city_id").references(() => cities.id),
  consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
  totpEnabled: boolean("totp_enabled").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});

export const brands = pgTable("brands", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
});

export const models = pgTable("models", {
  id: uuid("id").defaultRandom().primaryKey(),
  brandId: uuid("brand_id")
    .notNull()
    .references(() => brands.id),
  name: text("name").notNull(),
  segment: text("segment").notNull(),
  slug: text("slug").notNull().unique(),
  bodyType: text("body_type").notNull(),
  summary: text("summary"),
});

export const variants = pgTable("variants", {
  id: uuid("id").defaultRandom().primaryKey(),
  modelId: uuid("model_id")
    .notNull()
    .references(() => models.id),
  name: text("name").notNull(),
  fuel: text("fuel").notNull(),
  transmission: text("transmission").notNull(),
  seating: integer("seating").notNull(),
});

export const variantPrices = pgTable(
  "variant_prices",
  {
    variantId: uuid("variant_id")
      .notNull()
      .references(() => variants.id),
    cityId: uuid("city_id")
      .notNull()
      .references(() => cities.id),
    exShowroomPaise: bigint("ex_showroom_paise", { mode: "number" }).notNull(),
    effectiveFrom: date("effective_from").notNull(),
    isReferenceSeed: boolean("is_reference_seed").notNull().default(false),
  },
  (table) => [
    primaryKey({ columns: [table.variantId, table.cityId, table.effectiveFrom] }),
    check("chk_ex_showroom_positive", sql`${table.exShowroomPaise} > 0`),
  ]
);

export const dealers = pgTable("dealers", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerUserId: uuid("owner_user_id")
    .notNull()
    .unique()
    .references(() => users.id),
  legalName: text("legal_name").notNull(),
  displayName: text("display_name").notNull(),
  gstin: text("gstin").notNull().unique(),
  cityId: uuid("city_id")
    .notNull()
    .references(() => cities.id),
  address: text("address").notNull(),
  status: dealerStatusEnum("status").notNull().default("pending"),
  rejectionReason: text("rejection_reason"),
  ratingAvg: numeric("rating_avg", { precision: 3, scale: 2 }).notNull().default("0"),
  ratingCount: integer("rating_count").notNull().default(0),
  verifiedAt: timestamp("verified_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const dealerBrands = pgTable(
  "dealer_brands",
  {
    dealerId: uuid("dealer_id")
      .notNull()
      .references(() => dealers.id),
    brandId: uuid("brand_id")
      .notNull()
      .references(() => brands.id),
    authDocPath: text("auth_doc_path").notNull(),
  },
  (table) => [primaryKey({ columns: [table.dealerId, table.brandId] })]
);

export const pools = pgTable(
  "pools",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    cityId: uuid("city_id")
      .notNull()
      .references(() => cities.id),
    modelId: uuid("model_id").references(() => models.id),
    segmentFilter: text("segment_filter"),
    budgetMaxPaise: bigint("budget_max_paise", { mode: "number" }),
    cycleTag: text("cycle_tag").notNull().default("14-Day Standard"),
    state: poolStateEnum("state").notNull().default("draft"),
    minSize: integer("min_size").notNull(),
    targetSize: integer("target_size").notNull(),
    maxSize: integer("max_size"),
    opensAt: timestamp("opens_at", { withTimezone: true }).notNull(),
    closesAt: timestamp("closes_at", { withTimezone: true }).notNull(),
    biddingEndsAt: timestamp("bidding_ends_at", { withTimezone: true }),
    confirmEndsAt: timestamp("confirm_ends_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("chk_pools_min_size", sql`${table.minSize} >= 3`)]
);

export const poolVariants = pgTable(
  "pool_variants",
  {
    poolId: uuid("pool_id")
      .notNull()
      .references(() => pools.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => variants.id),
  },
  (table) => [primaryKey({ columns: [table.poolId, table.variantId] })]
);

export const poolMembers = pgTable(
  "pool_members",
  {
    poolId: uuid("pool_id")
      .notNull()
      .references(() => pools.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    variantId: uuid("variant_id")
      .notNull()
      .references(() => variants.id),
    colorPref: text("color_pref"),
    wantsExchange: boolean("wants_exchange").notNull().default(false),
    wantsFinanceQuote: boolean("wants_finance_quote").notNull().default(false),
    selectedBidId: uuid("selected_bid_id"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    leftAt: timestamp("left_at", { withTimezone: true }),
    confirmedAt: timestamp("confirmed_at", { withTimezone: true }),
  },
  (table) => [primaryKey({ columns: [table.poolId, table.userId] })]
);

export const bids = pgTable(
  "bids",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    poolId: uuid("pool_id")
      .notNull()
      .references(() => pools.id, { onDelete: "cascade" }),
    dealerId: uuid("dealer_id")
      .notNull()
      .references(() => dealers.id),
    status: bidStatusEnum("status").notNull().default("submitted"),
    deliveryDays: integer("delivery_days").notNull(),
    validUntil: date("valid_until").notNull(),
    terms: text("terms"),
    noHiddenChargesAttested: boolean("no_hidden_charges_attested").notNull(),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("uq_bids_pool_dealer").on(table.poolId, table.dealerId),
    check("chk_delivery_days", sql`${table.deliveryDays} between 1 and 180`),
    check("chk_no_hidden_attested", sql`${table.noHiddenChargesAttested} = true`),
  ]
);

export const bidTiers = pgTable(
  "bid_tiers",
  {
    bidId: uuid("bid_id")
      .notNull()
      .references(() => bids.id, { onDelete: "cascade" }),
    minBuyers: integer("min_buyers").notNull(),
    discountPaise: bigint("discount_paise", { mode: "number" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.bidId, table.minBuyers] }),
    check("chk_tier_min_buyers", sql`${table.minBuyers} >= 1`),
    check("chk_tier_discount", sql`${table.discountPaise} >= 0`),
  ]
);

export const bidLineItems = pgTable(
  "bid_line_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    bidId: uuid("bid_id")
      .notNull()
      .references(() => bids.id, { onDelete: "cascade" }),
    variantId: uuid("variant_id").references(() => variants.id),
    kind: text("kind").notNull(),
    label: text("label").notNull(),
    amountPaise: bigint("amount_paise", { mode: "number" }).notNull(),
    included: boolean("included").notNull().default(true),
  },
  (table) => [
    check(
      "chk_line_item_kind",
      sql`${table.kind} in ('ex_showroom','rto','insurance','tcs','handling','fastag','accessory','warranty','other')`
    ),
    check("chk_line_item_amount", sql`${table.amountPaise} >= 0`),
  ]
);

export const bidScores = pgTable("bid_scores", {
  bidId: uuid("bid_id")
    .primaryKey()
    .references(() => bids.id, { onDelete: "cascade" }),
  total: numeric("total", { precision: 8, scale: 2 }).notNull(),
  netOnRoadPaise: bigint("net_on_road_paise", { mode: "number" }).notNull(),
  applicableDiscountPaise: bigint("applicable_discount_paise", { mode: "number" }).notNull(),
  breakdown: jsonb("breakdown").notNull(),
  computedAt: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
});

export const deliveries = pgTable(
  "deliveries",
  {
    poolId: uuid("pool_id")
      .notNull()
      .references(() => pools.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    bidId: uuid("bid_id")
      .notNull()
      .references(() => bids.id),
    invoicePath: text("invoice_path").notNull(),
    deliveredOn: date("delivered_on").notNull(),
    verifiedBy: uuid("verified_by").references(() => users.id),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
  },
  (table) => [primaryKey({ columns: [table.poolId, table.userId] })]
);

export const reviews = pgTable(
  "reviews",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    dealerId: uuid("dealer_id")
      .notNull()
      .references(() => dealers.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    poolId: uuid("pool_id")
      .notNull()
      .references(() => pools.id),
    rating: integer("rating").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("uq_reviews_pool_user").on(table.poolId, table.userId),
    check("chk_review_rating", sql`${table.rating} between 1 and 5`),
  ]
);

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  channel: text("channel").notNull(),
  template: text("template").notNull(),
  payload: jsonb("payload").notNull(),
  idempotencyKey: text("idempotency_key").notNull().unique(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  status: text("status").notNull(),
});

export const notificationPreferences = pgTable("notification_preferences", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id),
  whatsappOptIn: boolean("whatsapp_opt_in").notNull().default(true),
  smsOptIn: boolean("sms_opt_in").notNull().default(true),
  emailOptIn: boolean("email_opt_in").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const auditLog = pgTable("audit_log", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  actorId: uuid("actor_id"),
  action: text("action").notNull(),
  entity: text("entity").notNull(),
  entityId: text("entity_id"),
  diff: jsonb("diff"),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

export const rankingWeights = pgTable("ranking_weights", {
  id: integer("id").primaryKey().default(1),
  price: integer("price").notNull(),
  delivery: integer("delivery").notNull(),
  rating: integer("rating").notNull(),
  freebies: integer("freebies").notNull(),
});

export const referrals = pgTable("referrals", {
  id: uuid("id").defaultRandom().primaryKey(),
  referrerId: uuid("referrer_id")
    .notNull()
    .references(() => users.id),
  poolId: uuid("pool_id")
    .notNull()
    .references(() => pools.id),
  referredUserId: uuid("referred_user_id")
    .notNull()
    .references(() => users.id),
  code: text("code").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const consents = pgTable("consents", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  purpose: text("purpose").notNull(),
  targetDealerId: uuid("target_dealer_id").references(() => dealers.id),
  policyVersion: text("policy_version").notNull(),
  granted: boolean("granted").notNull(),
  ipHash: text("ip_hash"),
  at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
});

export const contactReveals = pgTable(
  "contact_reveals",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    poolId: uuid("pool_id")
      .notNull()
      .references(() => pools.id),
    bidId: uuid("bid_id")
      .notNull()
      .references(() => bids.id),
    dealerId: uuid("dealer_id")
      .notNull()
      .references(() => dealers.id),
    buyerId: uuid("buyer_id")
      .notNull()
      .references(() => users.id),
    mode: text("mode").notNull(),
    consentId: uuid("consent_id")
      .notNull()
      .references(() => consents.id),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check("chk_reveal_mode", sql`${table.mode} in ('masked_call','direct')`)]
);

export const callSessions = pgTable("call_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  revealId: bigint("reveal_id", { mode: "number" })
    .notNull()
    .references(() => contactReveals.id),
  virtualNumber: text("virtual_number").notNull(),
  providerRef: text("provider_ref").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  durationS: integer("duration_s"),
});

export const honeytokens = pgTable("honeytokens", {
  id: uuid("id").defaultRandom().primaryKey(),
  dealerId: uuid("dealer_id")
    .notNull()
    .references(() => dealers.id),
  virtualNumber: text("virtual_number").notNull().unique(),
  label: text("label").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  triggeredAt: timestamp("triggered_at", { withTimezone: true }),
  alertNotes: text("alert_notes"),
});

export const poolQuestions = pgTable("pool_questions", {
  id: uuid("id").defaultRandom().primaryKey(),
  poolId: uuid("pool_id")
    .notNull()
    .references(() => pools.id, { onDelete: "cascade" }),
  authorUserId: uuid("author_user_id").references(() => users.id),
  authorHandle: text("author_handle").notNull(),
  role: userRoleEnum("role").notNull(),
  body: text("body").notNull(),
  moderated: boolean("moderated").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const otpChallenges = pgTable("otp_challenges", {
  id: uuid("id").defaultRandom().primaryKey(),
  phoneHmac: text("phone_hmac").notNull(),
  otpHash: text("otp_hash").notNull(),
  attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  consumedAt: timestamp("consumed_at", { withTimezone: true }),
  ipHash: text("ip_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const userSessions = pgTable("user_sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

export const verifiedSavingsLedger = pgTable("verified_savings_ledger", {
  id: uuid("id").defaultRandom().primaryKey(),
  cityName: text("city_name").notNull(),
  brandName: text("brand_name").notNull(),
  modelName: text("model_name").notNull(),
  variantName: text("variant_name").notNull(),
  poolSize: integer("pool_size").notNull(),
  exShowroomPaise: bigint("ex_showroom_paise", { mode: "number" }).notNull(),
  walkInQuotePaise: bigint("walk_in_quote_paise", { mode: "number" }).notNull(),
  winningBidPaise: bigint("winning_bid_paise", { mode: "number" }).notNull(),
  savingsPaise: bigint("savings_paise", { mode: "number" }).notNull(),
  isReferenceSeed: boolean("is_reference_seed").notNull().default(false),
  fulfilledMonth: text("fulfilled_month").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const deletionRequests = pgTable(
  "deletion_requests",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    requestType: text("request_type").notNull(),
    status: text("status").notNull().default("pending"),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("chk_deletion_request_type", sql`${table.requestType} in ('export','delete')`),
  ]
);

export const contactInquiries = pgTable(
  "contact_inquiries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    referenceCode: text("reference_code").notNull().unique(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phoneEncrypted: text("phone_encrypted"),
    phoneHmac: text("phone_hmac"),
    phoneMasked: text("phone_masked"),
    topic: text("topic").notNull(),
    citySlug: text("city_slug").notNull().default("mumbai"),
    message: text("message").notNull(),
    status: text("status").notNull().default("open"),
    adminNotes: text("admin_notes"),
    ipHash: text("ip_hash").notNull(),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check(
      "chk_contact_inquiry_topic",
      sql`${table.topic} in ('buyer_support','dealer_partnership','pool_question','grievance','press')`
    ),
    check(
      "chk_contact_inquiry_status",
      sql`${table.status} in ('open','in_review','resolved','spam')`
    ),
  ]
);

export const cityWaitlist = pgTable(
  "city_waitlist",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    citySlug: text("city_slug").notNull(),
    cityName: text("city_name").notNull(),
    contactChannel: text("contact_channel").notNull(),
    email: text("email"),
    phoneEncrypted: text("phone_encrypted"),
    contactHash: text("contact_hash").notNull(),
    contactMasked: text("contact_masked").notNull(),
    preferredModel: text("preferred_model"),
    ipHash: text("ip_hash").notNull(),
    consentAt: timestamp("consent_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("chk_city_waitlist_channel", sql`${table.contactChannel} in ('email','phone')`),
    uniqueIndex("uq_city_waitlist_city_contact").on(table.citySlug, table.contactHash),
  ]
);

export const authIdentities = pgTable(
  "auth_identities",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    subject: text("subject").notNull(),
    email: text("email"),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("chk_auth_identities_provider", sql`${table.provider} in ('google','email_password')`),
    unique("uq_auth_identities_provider_subject").on(table.provider, table.subject),
  ]
);

export const authCredentials = pgTable("auth_credentials", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  passwordHash: text("password_hash").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const authTokens = pgTable(
  "auth_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    purpose: text("purpose").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    ipHash: text("ip_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("chk_auth_tokens_purpose", sql`${table.purpose} in ('email_verify','password_reset')`),
  ]
);

export const authAttempts = pgTable("auth_attempts", {
  id: bigserial("id", { mode: "number" }).primaryKey(),
  identifierHash: text("identifier_hash").notNull(),
  ipHash: text("ip_hash").notNull(),
  action: text("action").notNull(),
  success: boolean("success").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
