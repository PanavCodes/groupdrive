-- Create least-privilege application roles for RLS enforcement
-- Mirrors Supabase role separation while staying 100% portable to standard PostgreSQL 16.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'convoy_anon') THEN
    CREATE ROLE convoy_anon NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'convoy_buyer') THEN
    CREATE ROLE convoy_buyer NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'convoy_dealer') THEN
    CREATE ROLE convoy_dealer NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'convoy_admin') THEN
    CREATE ROLE convoy_admin NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'convoy_service') THEN
    CREATE ROLE convoy_service LOGIN PASSWORD 'convoy_local_dev' NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT;
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO convoy_anon, convoy_buyer, convoy_dealer, convoy_admin, convoy_service;
GRANT convoy_anon, convoy_buyer, convoy_dealer, convoy_admin TO convoy_service;

CREATE SCHEMA IF NOT EXISTS app_auth;
GRANT USAGE ON SCHEMA app_auth TO convoy_anon, convoy_buyer, convoy_dealer, convoy_admin, convoy_service;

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
