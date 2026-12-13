# Production Operations Runbook

## 1. Environments & Architecture
- **Web App:** Next.js 16 App Router (`apps/web`) hosted on Vercel (`bom1` Mumbai region recommended).
- **Database:** PostgreSQL 16 (Supabase `ap-south-1` Mumbai in prod; Docker Compose or embedded PGlite locally).
- **Migrations:** Managed solely via `db/migrations/*.sql` + `pnpm db:migrate`. Never alter production tables ad hoc.

## 2. Health & Monitoring
- **Health endpoint:** `GET /api/health` verifies database connectivity (`SELECT 1`). Alert on >1 non-200 check in 60s.
- **Privacy & Raw Phone Guard:** `pnpm test:raw-phone` and ESLint `no-restricted-syntax` block raw `phone` column queries outside `lib/privacy/`.
- **RLS Verification:** `pnpm test:rls` verifies row isolation across `convoy_anon`, `convoy_buyer`, `convoy_dealer`, and `convoy_admin`.

## 3. Routine Maintenance
- **Daily:** Automated encrypted Postgres backup (`pg_dump` / Supabase PITR).
- **Monthly:** Run restore drill to staging DB, verify `SELECT count(*)` across `users`, `pools`, `bids`, `contact_reveals`, and log drill outcome.
- **Expand/Contract Migrations:** Deploy backward-compatible additive DDL first; drop old columns only after code deployment completes.
