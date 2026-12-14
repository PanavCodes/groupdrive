-- Convoy v3 Migration: Auth Identities (Google OAuth + Email/Password), Protected Credentials, Auth Tokens & Throttling
-- PRE-REQUISITE (Production): Capture a snapshot/pg_dump backup before applying this migration.
-- Executed statement-by-statement outside a transaction so CONCURRENTLY indexes never lock writes.

ALTER TABLE public.users
  ALTER COLUMN phone_encrypted DROP NOT NULL,
  ALTER COLUMN phone_hmac DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS uq_users_email_lower
  ON public.users (lower(email))
  WHERE email IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.auth_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('google', 'email_password')),
  subject text NOT NULL,
  email text,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, subject)
);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_auth_identities_user
  ON public.auth_identities (user_id);

CREATE TABLE IF NOT EXISTS public.auth_credentials (
  user_id uuid PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  password_hash text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.auth_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('email_verify', 'password_reset')),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  ip_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_auth_tokens_user_purpose
  ON public.auth_tokens (user_id, purpose, created_at DESC);

CREATE TABLE IF NOT EXISTS public.auth_attempts (
  id bigserial PRIMARY KEY,
  identifier_hash text NOT NULL,
  ip_hash text NOT NULL,
  action text NOT NULL CHECK (action IN ('password_login', 'password_register', 'password_reset', 'email_verify', 'link_phone')),
  success boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_auth_attempts_identifier_created
  ON public.auth_attempts (identifier_hash, created_at DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_auth_attempts_ip_created
  ON public.auth_attempts (ip_hash, created_at DESC);

GRANT SELECT ON public.auth_identities, public.auth_tokens, public.auth_attempts TO convoy_anon, convoy_buyer, convoy_dealer;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.auth_identities, public.auth_tokens, public.auth_attempts TO convoy_admin;
REVOKE ALL ON public.auth_credentials FROM PUBLIC, convoy_anon, convoy_buyer, convoy_dealer, convoy_admin;
GRANT USAGE, SELECT ON SEQUENCE public.auth_attempts_id_seq TO convoy_admin;

ALTER TABLE public.auth_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_identities FORCE ROW LEVEL SECURITY;
ALTER TABLE public.auth_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_credentials FORCE ROW LEVEL SECURITY;
ALTER TABLE public.auth_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_tokens FORCE ROW LEVEL SECURITY;
ALTER TABLE public.auth_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_attempts FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_auth_identities_self ON public.auth_identities;
CREATE POLICY p_auth_identities_self ON public.auth_identities
  FOR SELECT TO convoy_buyer, convoy_dealer
  USING (user_id = app_auth.current_user_id());

DROP POLICY IF EXISTS p_auth_identities_admin ON public.auth_identities;
CREATE POLICY p_auth_identities_admin ON public.auth_identities
  FOR ALL TO convoy_admin
  USING (app_auth.current_user_role() = 'admin')
  WITH CHECK (app_auth.current_user_role() = 'admin');

-- auth_credentials has ZERO permissive policies for any app role (including convoy_admin):
-- ONLY the dedicated server auth service may query password_hash.

DROP POLICY IF EXISTS p_auth_tokens_admin ON public.auth_tokens;
CREATE POLICY p_auth_tokens_admin ON public.auth_tokens
  FOR ALL TO convoy_admin
  USING (app_auth.current_user_role() = 'admin')
  WITH CHECK (app_auth.current_user_role() = 'admin');

DROP POLICY IF EXISTS p_auth_attempts_admin ON public.auth_attempts;
CREATE POLICY p_auth_attempts_admin ON public.auth_attempts
  FOR ALL TO convoy_admin
  USING (app_auth.current_user_role() = 'admin')
  WITH CHECK (app_auth.current_user_role() = 'admin');
