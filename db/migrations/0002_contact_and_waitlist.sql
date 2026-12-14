-- Convoy v2 Migration: Persisted Contact Inquiries & City Expansion Waitlist
-- Strict RLS: admin-only read/triage; zero row visibility for anon, buyer, or dealer roles.

CREATE TABLE IF NOT EXISTS contact_inquiries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code text UNIQUE NOT NULL,
  name text NOT NULL,
  email text NOT NULL,
  phone_encrypted text,
  phone_hmac text,
  phone_masked text,
  topic text NOT NULL CHECK (topic IN ('buyer_support','dealer_partnership','pool_question','grievance','press')),
  city_slug text NOT NULL DEFAULT 'mumbai',
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_review','resolved','spam')),
  admin_notes text,
  ip_hash text NOT NULL,
  consent_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS city_waitlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_slug text NOT NULL,
  city_name text NOT NULL,
  contact_channel text NOT NULL CHECK (contact_channel IN ('email','phone')),
  email text,
  phone_encrypted text,
  contact_hash text NOT NULL,
  contact_masked text NOT NULL,
  preferred_model text,
  ip_hash text NOT NULL,
  consent_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (city_slug, contact_hash)
);

CREATE INDEX IF NOT EXISTS idx_contact_inquiries_status_created
  ON contact_inquiries (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_inquiries_ip_created
  ON contact_inquiries (ip_hash, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_city_waitlist_city_created
  ON city_waitlist (city_slug, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_city_waitlist_ip_created
  ON city_waitlist (ip_hash, created_at DESC);

GRANT SELECT ON contact_inquiries, city_waitlist TO convoy_anon, convoy_buyer, convoy_dealer;
GRANT SELECT, INSERT, UPDATE, DELETE ON contact_inquiries, city_waitlist TO convoy_admin;

ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_inquiries FORCE ROW LEVEL SECURITY;
ALTER TABLE public.city_waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.city_waitlist FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_contact_inquiries_admin ON contact_inquiries;
CREATE POLICY p_contact_inquiries_admin ON contact_inquiries
  FOR ALL TO convoy_admin
  USING (app_auth.current_user_role() = 'admin')
  WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_city_waitlist_admin ON city_waitlist;
CREATE POLICY p_city_waitlist_admin ON city_waitlist
  FOR ALL TO convoy_admin
  USING (app_auth.current_user_role() = 'admin')
  WITH CHECK (app_auth.current_user_role() = 'admin');
