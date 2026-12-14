# GroupDrive

**Buy your car together. Pay less.**

GroupDrive is a group car-buying marketplace for India. Buyers who want the same car in the same city join one pool. Verified, authorised dealers send sealed, itemised on-road offers for the whole pool. Each buyer compares the offers and buys directly from the showroom, or walks away.

- **Free for buyers.** Dealers pay a fixed fee only after a car is delivered.
- **Private by default.** No WhatsApp groups. A dealer gets a buyer's number only after the buyer accepts that dealer's offer and agrees to share it.
- **Every rupee itemised.** Ex-showroom, RTO, insurance, TCS and extras, line by line.
- **Pilot market:** Mumbai, Navi Mumbai, Thane and nearby suburbs. Cars only.

> The repository codename is **Convoy** (package names such as `@convoy/web` and database roles such as `convoy_buyer`). The product name is GroupDrive.

## What's in the app

| Area | Pages |
|---|---|
| Discover | Home, budget search across 46 models from 12 brands, model pages with on-road estimates |
| Pools | Open pools with live progress, pool detail with status, offers and Q&A, join flow with OTP |
| Buyer | Sign in (OTP, password, optional Google), dashboard, privacy controls |
| Dealer | Application, verification, sealed bidding portal |
| Admin | Operations and trust console |
| Content | How it works, for dealers, FAQ, trust, privacy, terms, grievance, image credits |

Catalog prices are manufacturer reference values; on-road figures are estimates, not dealer quotes. Photo sources and licences are listed at `/image-credits`.

## Tech stack

- Next.js 16 (App Router), React 19, strict TypeScript
- Tailwind CSS v4 with design tokens, Radix UI primitives
- PostgreSQL via Drizzle ORM, with row-level security on every table; PGlite (embedded Postgres) locally
- Zod, React Hook Form, TanStack Query
- Vitest, Playwright and axe-core (WCAG 2.2 AA) at 360, 768 and 1280px
- pnpm workspaces

## Run locally

Requires Node.js 22+ and pnpm 10.

```powershell
pnpm install
Copy-Item .env.example .env
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open http://localhost:3000. The default `.env.example` uses PGlite data in `db/.local-pgdata`, so no Docker or cloud database is needed.

`pnpm db:seed` wipes and recreates the demo data. Only run it against a local or disposable database.

## Deploy the frontend on Vercel (demo mode)

The site deploys to Vercel **without a backend**. During the build, `pnpm demo:snapshot` migrates and seeds an embedded Postgres and packs it into `apps/web/demo/pgdata.tar.gz`. With `DATABASE_URL=pglite://demo` every server function loads that snapshot into memory, so all pages show real seeded cars, pools and offers.

Demo mode limits:
- Changes (joining a pool, contact forms) last only as long as one serverless instance, then reset.
- OTP and email go to the console providers, so sign-in does not deliver codes. Browsing everything works.

### One-time setup

1. Push this repository to GitHub and import it in Vercel.
2. In **Project Settings → General**, set **Root Directory** to `apps/web`. Vercel then reads `apps/web/vercel.json`, which sets the install command, the build command (`pnpm demo:snapshot && pnpm build`) and the Mumbai region.
3. In **Project Settings → Environment Variables**, add:

| Variable | Value |
|---|---|
| `DATABASE_URL` | `pglite://demo` |
| `NEXT_PUBLIC_SITE_URL` | Your Vercel URL, e.g. `https://groupdrive.vercel.app` |
| `NEXT_PUBLIC_SITE_NAME` | `GroupDrive` |
| `SESSION_SECRET` | 64 random hex characters |
| `PHONE_ENCRYPTION_KEY` | 64 random hex characters |
| `PHONE_HMAC_KEY` | 64 random hex characters |

Generate each key with:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Production refuses to start with the development keys from `.env.example`, and with `ALLOW_DEV_OTP_BYPASS` enabled. Leave that variable unset on Vercel.

4. Deploy. Every push to `main` redeploys; pull requests get preview URLs.

### Moving to a real backend later

Set `DATABASE_URL` to a managed Postgres (the plan is Supabase, Mumbai region), set `DATABASE_DIRECT_URL` for migrations, run `pnpm db:migrate`, change the Vercel build command to `pnpm build`, and configure the SMS, WhatsApp and email providers listed in `.env.example`. See [infrastructure and deployment](docs/docs/13-infrastructure-deployment.md).

## Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Start the app in development mode |
| `pnpm build` / `pnpm start` | Build and serve the production app |
| `pnpm lint` | ESLint, warnings treated as errors |
| `pnpm typecheck` | TypeScript check |
| `pnpm test` | Unit and domain tests (pricing, bid ranking, pool state machine, privacy) |
| `pnpm test:coverage` | Tests with coverage |
| `pnpm test:rls` | Row-level security integration tests |
| `pnpm test:raw-phone` | Guard against raw phone number access |
| `pnpm e2e` | Playwright and accessibility flows at 3 screen sizes (stop `pnpm dev` first) |
| `pnpm db:migrate` | Apply database migrations |
| `pnpm db:seed` | Reset and seed local demo data |
| `pnpm demo:snapshot` | Build the demo database snapshot used on Vercel |
| `pnpm db:up` / `pnpm db:down` | Start or stop the optional local Postgres container |

Before opening a pull request: `pnpm lint`, `pnpm typecheck` and `pnpm test` must pass. CI also runs the build and the e2e suite.

## Repository layout

```text
apps/web/          Next.js app: pages, API routes, components, domain logic
  app/             Routes: (marketing), (buyer), (dealer), (admin), api
  components/      ui/ primitives, layout/, domain/ feature components
  lib/             Domain logic, queries, auth, privacy, validators
  public/          Static assets and catalog images
  vercel.json      Vercel build settings (Root Directory = apps/web)
db/                SQL migrations, seed and demo snapshot scripts
e2e/               Playwright browser and accessibility tests
docs/docs/         PRD, requirements, architecture, design system, security
docs/ops/          Operations runbook
references/        Competitor research
prompts/           Project workflow prompts
scripts/           Repository checks
```

`AGENTS.md`, `CLAUDE.md` and `GEMINI.md` hold the same project rules for different coding agents.

## Key documents

- [Product requirements](docs/docs/02-PRD.md) and [functional requirements](docs/docs/03-requirements.md)
- [Competitor analysis](docs/docs/04-competitor-analysis.md)
- [Architecture and stack](docs/docs/05-architecture-and-stack.md)
- [Design system](docs/docs/07-design-system.md)
- [Security and privacy playbook](docs/docs/14-security-privacy-playbook.md)
- [Operations runbook](docs/ops/runbook.md)

## Privacy rules

- Never create buyer WhatsApp groups; notifications are one-to-one from the official number.
- Buyer phone numbers are revealed only through the consented, audited contact-reveal flow.
- Dealers never see other dealers' bids or buyers beyond their own awarded ones.
- No service-role keys or real credentials in client code or source control.
- Row-level security on every table, with tests.
- No PII or OTPs in logs, analytics or error reports.

## Licence

MIT. See [LICENSE](LICENSE).
