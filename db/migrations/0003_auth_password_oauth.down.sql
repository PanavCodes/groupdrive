-- Rollback script for 0003_auth_password_oauth.sql
-- Safe execution order: drops concurrent indexes, auth tables, and added email_verified column.
-- Note: Remove or backfill users WHERE phone_encrypted IS NULL from pre-migration backup before re-enforcing NOT NULL on phone_encrypted/phone_hmac.

DROP INDEX CONCURRENTLY IF EXISTS public.idx_auth_attempts_ip_created;
DROP INDEX CONCURRENTLY IF EXISTS public.idx_auth_attempts_identifier_created;
DROP INDEX CONCURRENTLY IF EXISTS public.idx_auth_tokens_user_purpose;
DROP INDEX CONCURRENTLY IF EXISTS public.idx_auth_identities_user;
DROP INDEX CONCURRENTLY IF EXISTS public.uq_users_email_lower;

DROP TABLE IF EXISTS public.auth_attempts;
DROP TABLE IF EXISTS public.auth_tokens;
DROP TABLE IF EXISTS public.auth_identities;
DROP TABLE IF EXISTS public.auth_credentials;

ALTER TABLE public.users
  DROP COLUMN IF EXISTS email_verified;
