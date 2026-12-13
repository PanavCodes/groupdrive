# 13 — Infrastructure, Domain, Database, Deployment

Prices and regions change. Every figure marked VERIFY must be checked on the provider's site before buying.

## 1. Domain
**Buy both:** `.in` (trust in India, cheap) and `.com` (if free). Redirect the secondary to primary.
| Where | Good for | Note |
|---|---|---|
| Namecheap | `.com`, `.in`, `.co.in`, easy DNS, free WHOIS privacy | Common, simple UI |
| GoDaddy India | `.in`, INR billing, UPI | Frequent renewal price jumps; read renewal price |
| BigRock / Hostinger | INR billing, `.in` | Fine for `.in` |
| Cloudflare Registrar | At-cost renewals | Supported TLDs are limited; check `.in` support (VERIFY) |
| Porkbun / Google-era alternatives | Cheap `.com` | Check `.in` support (VERIFY) |
Steps:
1. Shortlist 5 names. Check: domain, social handles, Play Store, IP India trademark search, "Convoy"-style generic names often taken.
2. Prefer short, spellable, no hyphens, easy over phone.
3. Register for 2+ years, turn on auto-renew and registrar lock, 2FA on the registrar account, use a founder-controlled email (not a college mail).
4. `.in` registration may need KYC/ID (VERIFY).
5. Point nameservers to **Cloudflare** (free DNS, CDN, DDoS, WAF, Turnstile). Keep registrar separate from DNS host for flexibility.
6. Email: Google Workspace or Zoho Mail for `you@domain`. Transactional email via Resend/Postmark/Amazon SES. Configure SPF, DKIM, DMARC (start `p=none`, move to `quarantine`).

## 2. Database
**Pick: PostgreSQL on Supabase, Mumbai region (ap-south-1, VERIFY availability).**
Why: Postgres + Row Level Security fits our dealer/buyer visibility rules, built-in auth, storage, realtime, cron; fastest path solo. Stay portable: use Drizzle + plain SQL migrations; keep vendor-specific code behind adapters so we can move to RDS/Neon/self-hosted.
Alternatives:
| Option | Use when |
|---|---|
| Neon | Serverless Postgres, branching for previews; check India/Asia region latency (VERIFY) |
| AWS RDS / Aurora Postgres (Mumbai) | Later scale, compliance demands, enterprise dealers |
| PlanetScale/MySQL, MongoDB | Not recommended: we need relations, constraints, RLS |
| Firebase | Not recommended: weak relational integrity and RLS-style rules for this domain |
Rules:
- Free tier for dev; **paid plan for production** (backups, no pausing, support). Enable PITR if available (VERIFY plan).
- Separate projects: dev, staging, prod. Never test on prod data.
- Connection pooling (PgBouncer/Supavisor) for serverless; use pooled URL in app, direct URL for migrations.
- Migrations only through Drizzle in CI; manual prod changes forbidden.
- Nightly `pg_dump` to separate storage (Cloudflare R2 / S3), encrypted, 30-day retention; monthly restore drill.
- Encrypt sensitive columns (phone, dealer docs paths) with app-level encryption (libsodium/pgcrypto) in addition to provider encryption at rest; HMAC of phone for lookup.

Other data services: Upstash Redis for rate limiting/counters (check region, VERIFY); Supabase Storage or Cloudflare R2 for files with signed URLs; Postgres full-text search is enough initially.

## 3. Hosting
**Pick: Vercel (Pro for commercial use; Hobby is non-commercial, VERIFY) with function region Mumbai `bom1` (VERIFY).**
Alternatives: Cloudflare Workers/Pages (cheap, fast edge), Railway/Render/Fly.io (long-running workers), AWS (Amplify/ECS) later, Coolify on a VPS (cheapest, more ops).
Background jobs: Supabase pg_cron + Edge Functions for state ticks; Inngest or Trigger.dev if workflows get complex.

## 4. Third-party services
| Need | Pick | Alternatives |
|---|---|---|
| OTP SMS (India) | MSG91 via Supabase "Send SMS" auth hook (VERIFY) | Twilio Verify, Textlocal, Gupshup |
| WhatsApp | Meta WhatsApp Cloud API direct | Gupshup, Interakt, AiSensy, Twilio |
| Masked calling | Exotel / Knowlarity / Ozonetel virtual numbers | Twilio Proxy (cost) |
| Email | Resend | Postmark, SES |
| Payments (P2) | Razorpay | Cashfree, PayU |
| Errors | Sentry | |
| Analytics | PostHog (cloud EU/US or self-host) | Plausible |
| Uptime | Better Stack / UptimeRobot | |
| Bot protection | Cloudflare Turnstile | hCaptcha |
| Secrets | Vercel/Supabase env, 1Password for team | Doppler |
| PDF | React-PDF or Playwright-to-PDF | |

India SMS needs DLT registration of entity, sender header and templates before OTPs send (VERIFY current process with your SMS vendor).

## 5. Environments and CI/CD
- Branches: `main` (prod), `develop` optional, feature branches with Vercel preview + Supabase staging.
- GitHub Actions: install, lint, typecheck, unit tests, migration dry run, Playwright E2E on preview, axe, Lighthouse CI.
- Deploy: merge to `main` -> prod after required checks + manual approval for migrations.
- Migrations: expand/contract pattern; backward-compatible deploys; rollback plan per migration.
- Feature flags: simple table or PostHog flags.

## 6. Observability
Sentry (front+back), structured JSON logs, PostHog events with no PII, uptime checks on `/api/health` and key pages, alerts to phone, weekly cost report.

## 7. Rough monthly cost at launch (VERIFY all; approximate)
Domains ~₹1,000-2,000/yr each · Vercel Pro ~$20 · Supabase Pro ~$25 · Sentry/PostHog free tiers · Email free-to-$20 · SMS/WhatsApp pay-per-message (dominant variable cost) · Masked calling pay-per-minute · Google Workspace/Zoho per user.
Budget roughly ₹8,000-15,000/month plus messaging; track cost per pool and cost per delivered car.

## 8. Production setup runbook
1. Create prod Supabase project (Mumbai), enable backups/PITR, set auth providers, RLS on.
2. Create Vercel project linked to GitHub; set env vars (prod scope only); set region.
3. Add domain in Vercel; set DNS in Cloudflare (proxy on for marketing, check SSL mode Full strict); enable HSTS.
4. Configure SPF/DKIM/DMARC; send test mail.
5. Wire SMS hook + WhatsApp webhooks; verify signatures on inbound webhooks.
6. Seed catalog via admin import, not dev seed.
7. Run migrations via CI; smoke test: signup -> join -> dealer bid -> award in staging then prod.
8. Enable Sentry, uptime, log retention; create runbook in `docs/ops/`.
9. Create 2 admin accounts with 2FA; remove dev accounts.
10. Backup restore drill before launch.
