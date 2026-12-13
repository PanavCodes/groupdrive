-- Convoy Initial Schema, Constraints, Monotonicity Trigger & Comprehensive RLS Policies

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'convoy_anon') THEN CREATE ROLE convoy_anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'convoy_buyer') THEN CREATE ROLE convoy_buyer NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'convoy_dealer') THEN CREATE ROLE convoy_dealer NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'convoy_admin') THEN CREATE ROLE convoy_admin NOLOGIN; END IF;
END $$;

CREATE SCHEMA IF NOT EXISTS app_auth;
GRANT USAGE ON SCHEMA public TO convoy_anon, convoy_buyer, convoy_dealer, convoy_admin;
GRANT USAGE ON SCHEMA app_auth TO convoy_anon, convoy_buyer, convoy_dealer, convoy_admin;

CREATE OR REPLACE FUNCTION app_auth.current_user_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION app_auth.current_user_role() RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(NULLIF(current_setting('app.current_user_role', true), ''), 'anon')
$$;

CREATE OR REPLACE FUNCTION app_auth.current_dealer_id() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.current_dealer_id', true), '')::uuid
$$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('buyer', 'dealer', 'admin');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'pool_state') THEN
    CREATE TYPE pool_state AS ENUM ('draft','open','locked','bidding','awarded','booking','fulfilled','cancelled','expired');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'dealer_status') THEN
    CREATE TYPE dealer_status AS ENUM ('pending','approved','rejected','suspended');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'bid_status') THEN
    CREATE TYPE bid_status AS ENUM ('submitted','withdrawn','won','lost');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS cities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  state text NOT NULL,
  state_code text NOT NULL,
  slug text UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_encrypted text NOT NULL,
  phone_hmac text UNIQUE NOT NULL,
  public_handle text NOT NULL,
  role user_role NOT NULL DEFAULT 'buyer',
  full_name text NOT NULL,
  public_display_name text NOT NULL,
  email text,
  city_id uuid REFERENCES cities(id),
  consent_at timestamptz NOT NULL,
  totp_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);

CREATE TABLE IF NOT EXISTS brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  slug text UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id uuid NOT NULL REFERENCES brands(id),
  name text NOT NULL,
  segment text NOT NULL,
  slug text UNIQUE NOT NULL,
  body_type text NOT NULL,
  summary text
);

CREATE TABLE IF NOT EXISTS variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES models(id),
  name text NOT NULL,
  fuel text NOT NULL,
  transmission text NOT NULL,
  seating int NOT NULL
);

CREATE TABLE IF NOT EXISTS variant_prices (
  variant_id uuid NOT NULL REFERENCES variants(id),
  city_id uuid NOT NULL REFERENCES cities(id),
  ex_showroom_paise bigint NOT NULL CHECK (ex_showroom_paise > 0),
  effective_from date NOT NULL,
  is_reference_seed boolean NOT NULL DEFAULT false,
  PRIMARY KEY (variant_id, city_id, effective_from)
);

CREATE TABLE IF NOT EXISTS dealers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid UNIQUE NOT NULL REFERENCES users(id),
  legal_name text NOT NULL,
  display_name text NOT NULL,
  gstin text UNIQUE NOT NULL,
  city_id uuid NOT NULL REFERENCES cities(id),
  address text NOT NULL,
  status dealer_status NOT NULL DEFAULT 'pending',
  rejection_reason text,
  rating_avg numeric(3,2) NOT NULL DEFAULT 0,
  rating_count int NOT NULL DEFAULT 0,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dealer_brands (
  dealer_id uuid NOT NULL REFERENCES dealers(id),
  brand_id uuid NOT NULL REFERENCES brands(id),
  auth_doc_path text NOT NULL,
  PRIMARY KEY (dealer_id, brand_id)
);

CREATE TABLE IF NOT EXISTS pools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  city_id uuid NOT NULL REFERENCES cities(id),
  model_id uuid REFERENCES models(id),
  segment_filter text,
  budget_max_paise bigint,
  cycle_tag text NOT NULL DEFAULT '14-Day Standard',
  state pool_state NOT NULL DEFAULT 'draft',
  min_size int NOT NULL CHECK (min_size >= 3),
  target_size int NOT NULL,
  max_size int,
  opens_at timestamptz NOT NULL,
  closes_at timestamptz NOT NULL,
  bidding_ends_at timestamptz,
  confirm_ends_at timestamptz,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pool_variants (
  pool_id uuid NOT NULL REFERENCES pools(id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES variants(id),
  PRIMARY KEY (pool_id, variant_id)
);

CREATE TABLE IF NOT EXISTS pool_members (
  pool_id uuid NOT NULL REFERENCES pools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users(id),
  variant_id uuid NOT NULL REFERENCES variants(id),
  color_pref text,
  wants_exchange boolean NOT NULL DEFAULT false,
  wants_finance_quote boolean NOT NULL DEFAULT false,
  selected_bid_id uuid,
  joined_at timestamptz NOT NULL DEFAULT now(),
  left_at timestamptz,
  confirmed_at timestamptz,
  PRIMARY KEY (pool_id, user_id)
);

CREATE TABLE IF NOT EXISTS bids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id uuid NOT NULL REFERENCES pools(id) ON DELETE CASCADE,
  dealer_id uuid NOT NULL REFERENCES dealers(id),
  status bid_status NOT NULL DEFAULT 'submitted',
  delivery_days int NOT NULL CHECK (delivery_days BETWEEN 1 AND 180),
  valid_until date NOT NULL,
  terms text,
  no_hidden_charges_attested boolean NOT NULL CHECK (no_hidden_charges_attested = true),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (pool_id, dealer_id)
);

CREATE TABLE IF NOT EXISTS bid_tiers (
  bid_id uuid NOT NULL REFERENCES bids(id) ON DELETE CASCADE,
  min_buyers int NOT NULL CHECK (min_buyers >= 1),
  discount_paise bigint NOT NULL CHECK (discount_paise >= 0),
  PRIMARY KEY (bid_id, min_buyers)
);

CREATE OR REPLACE FUNCTION check_bid_tiers_monotonic() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  prev_discount bigint := -1;
  rec record;
BEGIN
  FOR rec IN
    SELECT min_buyers, discount_paise
    FROM bid_tiers
    WHERE bid_id = COALESCE(NEW.bid_id, OLD.bid_id)
    ORDER BY min_buyers ASC
  LOOP
    IF rec.discount_paise <= prev_discount THEN
      RAISE EXCEPTION 'bid_tiers discount_paise must strictly increase with min_buyers (at min_buyers=%)', rec.min_buyers;
    END IF;
    prev_discount := rec.discount_paise;
  END LOOP;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS trg_bid_tiers_monotonic ON bid_tiers;
CREATE CONSTRAINT TRIGGER trg_bid_tiers_monotonic
AFTER INSERT OR UPDATE OR DELETE ON bid_tiers
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION check_bid_tiers_monotonic();

CREATE TABLE IF NOT EXISTS bid_line_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bid_id uuid NOT NULL REFERENCES bids(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES variants(id),
  kind text NOT NULL CHECK (kind IN ('ex_showroom','rto','insurance','tcs','handling','fastag','accessory','warranty','other')),
  label text NOT NULL,
  amount_paise bigint NOT NULL CHECK (amount_paise >= 0),
  included boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS bid_scores (
  bid_id uuid PRIMARY KEY REFERENCES bids(id) ON DELETE CASCADE,
  total numeric(8,2) NOT NULL,
  net_on_road_paise bigint NOT NULL,
  applicable_discount_paise bigint NOT NULL,
  breakdown jsonb NOT NULL,
  computed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS deliveries (
  pool_id uuid NOT NULL REFERENCES pools(id),
  user_id uuid NOT NULL REFERENCES users(id),
  bid_id uuid NOT NULL REFERENCES bids(id),
  invoice_path text NOT NULL,
  delivered_on date NOT NULL,
  verified_by uuid REFERENCES users(id),
  verified_at timestamptz,
  PRIMARY KEY (pool_id, user_id)
);

CREATE TABLE IF NOT EXISTS reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dealer_id uuid NOT NULL REFERENCES dealers(id),
  user_id uuid NOT NULL REFERENCES users(id),
  pool_id uuid NOT NULL REFERENCES pools(id),
  rating int NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (pool_id, user_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  channel text NOT NULL,
  template text NOT NULL,
  payload jsonb NOT NULL,
  idempotency_key text UNIQUE NOT NULL,
  sent_at timestamptz,
  status text NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES users(id),
  whatsapp_opt_in boolean NOT NULL DEFAULT true,
  sms_opt_in boolean NOT NULL DEFAULT true,
  email_opt_in boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY,
  actor_id uuid,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id text,
  diff jsonb,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ranking_weights (
  id int PRIMARY KEY DEFAULT 1,
  price int NOT NULL,
  delivery int NOT NULL,
  rating int NOT NULL,
  freebies int NOT NULL
);

CREATE TABLE IF NOT EXISTS referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid NOT NULL REFERENCES users(id),
  pool_id uuid NOT NULL REFERENCES pools(id),
  referred_user_id uuid NOT NULL REFERENCES users(id),
  code text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  purpose text NOT NULL,
  target_dealer_id uuid REFERENCES dealers(id),
  policy_version text NOT NULL,
  granted boolean NOT NULL,
  ip_hash text,
  at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS contact_reveals (
  id bigserial PRIMARY KEY,
  pool_id uuid NOT NULL REFERENCES pools(id),
  bid_id uuid NOT NULL REFERENCES bids(id),
  dealer_id uuid NOT NULL REFERENCES dealers(id),
  buyer_id uuid NOT NULL REFERENCES users(id),
  mode text NOT NULL CHECK (mode IN ('masked_call','direct')),
  consent_id uuid NOT NULL REFERENCES consents(id),
  at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS call_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reveal_id bigint NOT NULL REFERENCES contact_reveals(id),
  virtual_number text NOT NULL,
  provider_ref text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  duration_s int
);

CREATE TABLE IF NOT EXISTS honeytokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dealer_id uuid NOT NULL REFERENCES dealers(id),
  virtual_number text UNIQUE NOT NULL,
  label text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  triggered_at timestamptz,
  alert_notes text
);

CREATE TABLE IF NOT EXISTS pool_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_id uuid NOT NULL REFERENCES pools(id) ON DELETE CASCADE,
  author_user_id uuid REFERENCES users(id),
  author_handle text NOT NULL,
  role user_role NOT NULL,
  body text NOT NULL,
  moderated boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS otp_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_hmac text NOT NULL,
  otp_hash text NOT NULL,
  attempts int NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  token_hash text UNIQUE NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);

CREATE TABLE IF NOT EXISTS verified_savings_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_name text NOT NULL,
  brand_name text NOT NULL,
  model_name text NOT NULL,
  variant_name text NOT NULL,
  pool_size int NOT NULL,
  ex_showroom_paise bigint NOT NULL,
  walk_in_quote_paise bigint NOT NULL,
  winning_bid_paise bigint NOT NULL,
  savings_paise bigint NOT NULL,
  is_reference_seed boolean NOT NULL DEFAULT false,
  fulfilled_month text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS deletion_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id),
  request_type text NOT NULL CHECK (request_type IN ('export','delete')),
  status text NOT NULL DEFAULT 'pending',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes per docs/06
CREATE INDEX IF NOT EXISTS idx_pools_city_model_state ON pools(city_id, model_id, state);
CREATE INDEX IF NOT EXISTS idx_pool_members_user ON pool_members(user_id);
CREATE INDEX IF NOT EXISTS idx_bids_pool ON bids(pool_id);
CREATE INDEX IF NOT EXISTS idx_notifications_idempotency ON notifications(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_consents_user ON consents(user_id);
CREATE INDEX IF NOT EXISTS idx_contact_reveals_dealer_buyer ON contact_reveals(dealer_id, buyer_id);
CREATE INDEX IF NOT EXISTS idx_otp_phone_hmac ON otp_challenges(phone_hmac, created_at);

-- Grants to least-privilege app roles (RLS filters actual row visibility)
GRANT SELECT ON ALL TABLES IN SCHEMA public TO convoy_anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO convoy_buyer, convoy_dealer, convoy_admin;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO convoy_buyer, convoy_dealer, convoy_admin;

-- Enable & force RLS on EVERY table
DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN
    SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY;', tbl);
  END LOOP;
END $$;

-- Helper clean reset of policies for idempotency
-- Public catalog & open pool read tables:
DROP POLICY IF EXISTS p_cities_read ON cities;
CREATE POLICY p_cities_read ON cities FOR SELECT TO convoy_anon, convoy_buyer, convoy_dealer, convoy_admin USING (true);
DROP POLICY IF EXISTS p_cities_admin ON cities;
CREATE POLICY p_cities_admin ON cities FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_brands_read ON brands;
CREATE POLICY p_brands_read ON brands FOR SELECT TO convoy_anon, convoy_buyer, convoy_dealer, convoy_admin USING (true);
DROP POLICY IF EXISTS p_brands_admin ON brands;
CREATE POLICY p_brands_admin ON brands FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_models_read ON models;
CREATE POLICY p_models_read ON models FOR SELECT TO convoy_anon, convoy_buyer, convoy_dealer, convoy_admin USING (true);
DROP POLICY IF EXISTS p_models_admin ON models;
CREATE POLICY p_models_admin ON models FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_variants_read ON variants;
CREATE POLICY p_variants_read ON variants FOR SELECT TO convoy_anon, convoy_buyer, convoy_dealer, convoy_admin USING (true);
DROP POLICY IF EXISTS p_variants_admin ON variants;
CREATE POLICY p_variants_admin ON variants FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_variant_prices_read ON variant_prices;
CREATE POLICY p_variant_prices_read ON variant_prices FOR SELECT TO convoy_anon, convoy_buyer, convoy_dealer, convoy_admin USING (true);
DROP POLICY IF EXISTS p_variant_prices_admin ON variant_prices;
CREATE POLICY p_variant_prices_admin ON variant_prices FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_ranking_weights_read ON ranking_weights;
CREATE POLICY p_ranking_weights_read ON ranking_weights FOR SELECT TO convoy_anon, convoy_buyer, convoy_dealer, convoy_admin USING (true);
DROP POLICY IF EXISTS p_ranking_weights_admin ON ranking_weights;
CREATE POLICY p_ranking_weights_admin ON ranking_weights FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_savings_read ON verified_savings_ledger;
CREATE POLICY p_savings_read ON verified_savings_ledger FOR SELECT TO convoy_anon, convoy_buyer, convoy_dealer, convoy_admin USING (true);
DROP POLICY IF EXISTS p_savings_admin ON verified_savings_ledger;
CREATE POLICY p_savings_admin ON verified_savings_ledger FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

-- Users: strictly self or admin (dealers NEVER read arbitrary buyers!)
DROP POLICY IF EXISTS p_users_self ON users;
CREATE POLICY p_users_self ON users FOR SELECT TO convoy_buyer, convoy_dealer
  USING (id = app_auth.current_user_id());
DROP POLICY IF EXISTS p_users_self_update ON users;
CREATE POLICY p_users_self_update ON users FOR UPDATE TO convoy_buyer, convoy_dealer
  USING (id = app_auth.current_user_id()) WITH CHECK (id = app_auth.current_user_id());
DROP POLICY IF EXISTS p_users_dealer_consented ON users;
CREATE POLICY p_users_dealer_consented ON users FOR SELECT TO convoy_dealer
  USING (
    EXISTS (
      SELECT 1 FROM contact_reveals cr
      JOIN consents c ON c.id = cr.consent_id
      WHERE cr.buyer_id = users.id
        AND cr.dealer_id = app_auth.current_dealer_id()
        AND c.granted = true
    )
  );
DROP POLICY IF EXISTS p_users_admin ON users;
CREATE POLICY p_users_admin ON users FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

-- Dealers & dealer_brands
DROP POLICY IF EXISTS p_dealers_public_approved ON dealers;
CREATE POLICY p_dealers_public_approved ON dealers FOR SELECT TO convoy_anon, convoy_buyer, convoy_dealer
  USING (status = 'approved' OR owner_user_id = app_auth.current_user_id());
DROP POLICY IF EXISTS p_dealers_owner_insert ON dealers;
CREATE POLICY p_dealers_owner_insert ON dealers FOR INSERT TO convoy_buyer, convoy_dealer
  WITH CHECK (owner_user_id = app_auth.current_user_id());
DROP POLICY IF EXISTS p_dealers_admin ON dealers;
CREATE POLICY p_dealers_admin ON dealers FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_dealer_brands_read ON dealer_brands;
CREATE POLICY p_dealer_brands_read ON dealer_brands FOR SELECT TO convoy_buyer, convoy_dealer
  USING (
    dealer_id = app_auth.current_dealer_id()
    OR EXISTS (SELECT 1 FROM dealers d WHERE d.id = dealer_brands.dealer_id AND d.status = 'approved')
  );
DROP POLICY IF EXISTS p_dealer_brands_admin ON dealer_brands;
CREATE POLICY p_dealer_brands_admin ON dealer_brands FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

-- Pools & pool_variants
DROP POLICY IF EXISTS p_pools_read ON pools;
CREATE POLICY p_pools_read ON pools FOR SELECT TO convoy_anon, convoy_buyer, convoy_dealer
  USING (state <> 'draft' OR created_by = app_auth.current_user_id());
DROP POLICY IF EXISTS p_pools_buyer_create ON pools;
CREATE POLICY p_pools_buyer_create ON pools FOR INSERT TO convoy_buyer
  WITH CHECK (created_by = app_auth.current_user_id());
DROP POLICY IF EXISTS p_pools_admin ON pools;
CREATE POLICY p_pools_admin ON pools FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_pool_variants_read ON pool_variants;
CREATE POLICY p_pool_variants_read ON pool_variants FOR SELECT TO convoy_anon, convoy_buyer, convoy_dealer
  USING (true);
DROP POLICY IF EXISTS p_pool_variants_admin ON pool_variants;
CREATE POLICY p_pool_variants_admin ON pool_variants FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

-- Pool members: buyer reads own row; dealer ONLY sees rows after buyer confirmed & won bid & consented reveal exists; NEVER anon!
DROP POLICY IF EXISTS p_pool_members_buyer ON pool_members;
CREATE POLICY p_pool_members_buyer ON pool_members FOR ALL TO convoy_buyer
  USING (user_id = app_auth.current_user_id())
  WITH CHECK (user_id = app_auth.current_user_id());
DROP POLICY IF EXISTS p_pool_members_dealer_awarded ON pool_members;
CREATE POLICY p_pool_members_dealer_awarded ON pool_members FOR SELECT TO convoy_dealer
  USING (
    confirmed_at IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM bids b
      JOIN contact_reveals cr ON cr.bid_id = b.id AND cr.buyer_id = pool_members.user_id
      JOIN consents c ON c.id = cr.consent_id
      WHERE b.pool_id = pool_members.pool_id
        AND b.dealer_id = app_auth.current_dealer_id()
        AND b.status = 'won'
        AND c.granted = true
    )
  );
DROP POLICY IF EXISTS p_pool_members_admin ON pool_members;
CREATE POLICY p_pool_members_admin ON pool_members FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

-- Bids (critical sealed-bid isolation!)
-- Dealer reads/writes ONLY own bids. Buyer reads bids ONLY when pool state >= 'awarded' AND they are a member. Anon sees NO bids!
DROP POLICY IF EXISTS p_bids_dealer_own ON bids;
CREATE POLICY p_bids_dealer_own ON bids FOR ALL TO convoy_dealer
  USING (dealer_id = app_auth.current_dealer_id())
  WITH CHECK (
    dealer_id = app_auth.current_dealer_id()
    AND EXISTS (
      SELECT 1 FROM pools p
      JOIN dealers d ON d.id = app_auth.current_dealer_id()
      WHERE p.id = bids.pool_id
        AND p.state = 'bidding'
        AND p.city_id = d.city_id
        AND d.status = 'approved'
    )
  );
DROP POLICY IF EXISTS p_bids_buyer_post_award ON bids;
CREATE POLICY p_bids_buyer_post_award ON bids FOR SELECT TO convoy_buyer
  USING (
    EXISTS (
      SELECT 1 FROM pools p
      JOIN pool_members pm ON pm.pool_id = p.id
      WHERE p.id = bids.pool_id
        AND pm.user_id = app_auth.current_user_id()
        AND pm.left_at IS NULL
        AND p.state IN ('awarded','booking','fulfilled')
    )
  );
DROP POLICY IF EXISTS p_bids_admin ON bids;
CREATE POLICY p_bids_admin ON bids FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

-- Bid tiers, line items, scores follow exact same bid visibility
DROP POLICY IF EXISTS p_bid_tiers_dealer ON bid_tiers;
CREATE POLICY p_bid_tiers_dealer ON bid_tiers FOR ALL TO convoy_dealer
  USING (EXISTS (SELECT 1 FROM bids b WHERE b.id = bid_tiers.bid_id AND b.dealer_id = app_auth.current_dealer_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM bids b WHERE b.id = bid_tiers.bid_id AND b.dealer_id = app_auth.current_dealer_id()));
DROP POLICY IF EXISTS p_bid_tiers_buyer ON bid_tiers;
CREATE POLICY p_bid_tiers_buyer ON bid_tiers FOR SELECT TO convoy_buyer
  USING (
    EXISTS (
      SELECT 1 FROM bids b
      JOIN pools p ON p.id = b.pool_id
      JOIN pool_members pm ON pm.pool_id = p.id
      WHERE b.id = bid_tiers.bid_id
        AND pm.user_id = app_auth.current_user_id()
        AND pm.left_at IS NULL
        AND p.state IN ('awarded','booking','fulfilled')
    )
  );
DROP POLICY IF EXISTS p_bid_tiers_admin ON bid_tiers;
CREATE POLICY p_bid_tiers_admin ON bid_tiers FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_bid_items_dealer ON bid_line_items;
CREATE POLICY p_bid_items_dealer ON bid_line_items FOR ALL TO convoy_dealer
  USING (EXISTS (SELECT 1 FROM bids b WHERE b.id = bid_line_items.bid_id AND b.dealer_id = app_auth.current_dealer_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM bids b WHERE b.id = bid_line_items.bid_id AND b.dealer_id = app_auth.current_dealer_id()));
DROP POLICY IF EXISTS p_bid_items_buyer ON bid_line_items;
CREATE POLICY p_bid_items_buyer ON bid_line_items FOR SELECT TO convoy_buyer
  USING (
    EXISTS (
      SELECT 1 FROM bids b
      JOIN pools p ON p.id = b.pool_id
      JOIN pool_members pm ON pm.pool_id = p.id
      WHERE b.id = bid_line_items.bid_id
        AND pm.user_id = app_auth.current_user_id()
        AND pm.left_at IS NULL
        AND p.state IN ('awarded','booking','fulfilled')
    )
  );
DROP POLICY IF EXISTS p_bid_items_admin ON bid_line_items;
CREATE POLICY p_bid_items_admin ON bid_line_items FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_bid_scores_dealer ON bid_scores;
CREATE POLICY p_bid_scores_dealer ON bid_scores FOR SELECT TO convoy_dealer
  USING (EXISTS (SELECT 1 FROM bids b WHERE b.id = bid_scores.bid_id AND b.dealer_id = app_auth.current_dealer_id()));
DROP POLICY IF EXISTS p_bid_scores_buyer ON bid_scores;
CREATE POLICY p_bid_scores_buyer ON bid_scores FOR SELECT TO convoy_buyer
  USING (
    EXISTS (
      SELECT 1 FROM bids b
      JOIN pools p ON p.id = b.pool_id
      JOIN pool_members pm ON pm.pool_id = p.id
      WHERE b.id = bid_scores.bid_id
        AND pm.user_id = app_auth.current_user_id()
        AND pm.left_at IS NULL
        AND p.state IN ('awarded','booking','fulfilled')
    )
  );
DROP POLICY IF EXISTS p_bid_scores_admin ON bid_scores;
CREATE POLICY p_bid_scores_admin ON bid_scores FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

-- Deliveries, reviews, notifications, preferences, consents, contact_reveals, calls, honeytokens, Q&A, audit
DROP POLICY IF EXISTS p_deliveries_buyer ON deliveries;
CREATE POLICY p_deliveries_buyer ON deliveries FOR ALL TO convoy_buyer
  USING (user_id = app_auth.current_user_id()) WITH CHECK (user_id = app_auth.current_user_id());
DROP POLICY IF EXISTS p_deliveries_dealer ON deliveries;
CREATE POLICY p_deliveries_dealer ON deliveries FOR SELECT TO convoy_dealer
  USING (EXISTS (SELECT 1 FROM bids b WHERE b.id = deliveries.bid_id AND b.dealer_id = app_auth.current_dealer_id()));
DROP POLICY IF EXISTS p_deliveries_admin ON deliveries;
CREATE POLICY p_deliveries_admin ON deliveries FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_reviews_read ON reviews;
CREATE POLICY p_reviews_read ON reviews FOR SELECT TO convoy_anon, convoy_buyer, convoy_dealer USING (true);
DROP POLICY IF EXISTS p_reviews_buyer_insert ON reviews;
CREATE POLICY p_reviews_buyer_insert ON reviews FOR INSERT TO convoy_buyer
  WITH CHECK (
    user_id = app_auth.current_user_id()
    AND EXISTS (SELECT 1 FROM deliveries d WHERE d.pool_id = reviews.pool_id AND d.user_id = app_auth.current_user_id() AND d.verified_at IS NOT NULL)
  );
DROP POLICY IF EXISTS p_reviews_admin ON reviews;
CREATE POLICY p_reviews_admin ON reviews FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_notifications_self ON notifications;
CREATE POLICY p_notifications_self ON notifications FOR SELECT TO convoy_buyer, convoy_dealer USING (user_id = app_auth.current_user_id());
DROP POLICY IF EXISTS p_notifications_admin ON notifications;
CREATE POLICY p_notifications_admin ON notifications FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_prefs_self ON notification_preferences;
CREATE POLICY p_prefs_self ON notification_preferences FOR ALL TO convoy_buyer, convoy_dealer
  USING (user_id = app_auth.current_user_id()) WITH CHECK (user_id = app_auth.current_user_id());
DROP POLICY IF EXISTS p_prefs_admin ON notification_preferences;
CREATE POLICY p_prefs_admin ON notification_preferences FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_referrals_self ON referrals;
CREATE POLICY p_referrals_self ON referrals FOR SELECT TO convoy_buyer USING (referrer_id = app_auth.current_user_id());
DROP POLICY IF EXISTS p_referrals_admin ON referrals;
CREATE POLICY p_referrals_admin ON referrals FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_consents_self ON consents;
CREATE POLICY p_consents_self ON consents FOR ALL TO convoy_buyer, convoy_dealer
  USING (user_id = app_auth.current_user_id()) WITH CHECK (user_id = app_auth.current_user_id());
DROP POLICY IF EXISTS p_consents_dealer_target ON consents;
CREATE POLICY p_consents_dealer_target ON consents FOR SELECT TO convoy_dealer
  USING (target_dealer_id = app_auth.current_dealer_id() AND granted = true);
DROP POLICY IF EXISTS p_consents_admin ON consents;
CREATE POLICY p_consents_admin ON consents FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_contact_reveals_participants ON contact_reveals;
CREATE POLICY p_contact_reveals_participants ON contact_reveals FOR SELECT TO convoy_buyer, convoy_dealer
  USING (buyer_id = app_auth.current_user_id() OR dealer_id = app_auth.current_dealer_id());
DROP POLICY IF EXISTS p_contact_reveals_admin ON contact_reveals;
CREATE POLICY p_contact_reveals_admin ON contact_reveals FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_call_sessions_participants ON call_sessions;
CREATE POLICY p_call_sessions_participants ON call_sessions FOR SELECT TO convoy_buyer, convoy_dealer
  USING (
    EXISTS (
      SELECT 1 FROM contact_reveals cr
      WHERE cr.id = call_sessions.reveal_id
        AND (cr.buyer_id = app_auth.current_user_id() OR cr.dealer_id = app_auth.current_dealer_id())
    )
  );
DROP POLICY IF EXISTS p_call_sessions_admin ON call_sessions;
CREATE POLICY p_call_sessions_admin ON call_sessions FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_honeytokens_admin ON honeytokens;
CREATE POLICY p_honeytokens_admin ON honeytokens FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_pool_questions_read ON pool_questions;
CREATE POLICY p_pool_questions_read ON pool_questions FOR SELECT TO convoy_anon, convoy_buyer, convoy_dealer
  USING (moderated = false);
DROP POLICY IF EXISTS p_pool_questions_write ON pool_questions;
CREATE POLICY p_pool_questions_write ON pool_questions FOR INSERT TO convoy_buyer, convoy_dealer
  WITH CHECK (author_user_id = app_auth.current_user_id());
DROP POLICY IF EXISTS p_pool_questions_admin ON pool_questions;
CREATE POLICY p_pool_questions_admin ON pool_questions FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_deletion_self ON deletion_requests;
CREATE POLICY p_deletion_self ON deletion_requests FOR ALL TO convoy_buyer, convoy_dealer
  USING (user_id = app_auth.current_user_id()) WITH CHECK (user_id = app_auth.current_user_id());
DROP POLICY IF EXISTS p_deletion_admin ON deletion_requests;
CREATE POLICY p_deletion_admin ON deletion_requests FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_audit_admin ON audit_log;
CREATE POLICY p_audit_admin ON audit_log FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_otp_admin ON otp_challenges;
CREATE POLICY p_otp_admin ON otp_challenges FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_sessions_admin ON user_sessions;
CREATE POLICY p_sessions_admin ON user_sessions FOR ALL TO convoy_admin USING (app_auth.current_user_role() = 'admin') WITH CHECK (app_auth.current_user_role() = 'admin');
