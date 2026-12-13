# 05 — Architecture & Stack

## Stack
| Layer | Choice | Why |
|---|---|---|
| Web | Next.js App Router, React, TypeScript strict | SSR/SEO, one codebase |
| UI | Tailwind v4, shadcn/ui (Radix), lucide icons | Accessible primitives, tokens |
| Forms/validation | React Hook Form + Zod | Shared schemas client/server |
| Data fetching | Server Components + TanStack Query for client mutations | |
| DB | Postgres on Supabase | Auth, RLS, storage, realtime, cron |
| ORM | Drizzle | Typed SQL, migrations |
| Auth | Supabase Auth phone OTP (SMS via MSG91 or Twilio) | India OTP |
| Notifications | WhatsApp Cloud API or Gupshup/Interakt; SMS fallback; Resend email | Pools live on WhatsApp |
| Jobs | Supabase pg_cron + Edge Functions (or Vercel Cron) | State transitions |
| Files | Supabase Storage with signed URLs | Dealer docs, invoices |
| Payments (P2) | Razorpay (token via partner-compliant flow) | See docs/10 |
| Analytics | PostHog (PII scrubbed) | |
| Errors | Sentry | |
| Hosting | Vercel + Supabase Mumbai region | Latency, data residency |
| Tests | Vitest, Playwright, axe-core | |

## Folder layout
```
apps/web/
  app/
    (marketing)/          # home, how-it-works, for-dealers, faq, trust
    (buyer)/              # cars, pools, dashboard
    (dealer)/dealer/      # portal
    (admin)/admin/
    api/                  # route handlers (thin)
  components/ui/          # shadcn primitives
  components/domain/      # PoolCard, BidTable, PriceBreakdown, CountdownBar
  lib/
    domain/               # pure logic: pool-state.ts, ranking.ts, pricing.ts (unit tested)
    db/                   # drizzle schema, queries
    notify/               # channel adapters
    auth/ money/ validators/
  content/                # MDX guides
db/migrations, db/seed
e2e/
docs/ references/ prompts/
```

## Key modules
- `pool-state.ts`: pure transition function `(pool, event, now) -> pool | error`. All side effects (notify, audit) happen in service layer.
- `ranking.ts`: `rankBids(bids, weights, poolSize) -> RankedBid[]` with score breakdown. Deterministic.
- `pricing.ts`: on-road estimate builder (ex-showroom, RTO by state rule table, insurance estimate, TCS 1% over Rs 10 lakh, handling). Rule tables versioned in DB; **VERIFY rates** per state at build time.
- `notify`: adapter interface `send(channel, template, payload)`; idempotency key per event.

## Security
- RLS on every table; dealers see only own bids and pools in their city/brands.
- Buyer PII exposed to dealer only post-confirmation via a view.
- Rate limit OTP and API; Cloudflare Turnstile on public forms.
- Audit log table for admin and state changes.

## Environments
local (Supabase CLI) -> preview (per PR) -> production. Seed script produces a realistic Mumbai Metropolitan Region pilot dataset.

## Decision log
Keep `docs/adr/NNN-title.md` for any stack deviation.

## Addendum
Database and hosting decisions with alternatives, region choices, backups, and production runbook: see `docs/13-infrastructure-deployment.md`. Privacy architecture (masked calling, consented reveal, honeytokens, no WhatsApp groups): see `docs/14-security-privacy-playbook.md`.
Extra modules: `lib/privacy/reveal.ts` (only code path that can read a raw buyer phone), `lib/privacy/honeytoken.ts`, `lib/telephony/` adapter (Exotel/Knowlarity), `lib/consent/`.
