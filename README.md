# Convoy

Convoy is a group car-buying marketplace for India. Buyers join a private pool for the same car in the Mumbai Metropolitan Region (MMR); verified local dealers submit sealed bids; each buyer reviews the offers and purchases directly from the dealer.

The buyer experience is free. Dealers pay a success fee for delivered cars. Convoy does not hold buyer funds in the MVP.

## Product scope

- **Cars only**, focused on Mumbai, Navi Mumbai, Thane, and nearby suburbs.
- Budget-first car discovery with estimated Maharashtra on-road prices, model photos, and variant details.
- Private buyer pools with progress and timing information.
- Sealed dealer bids, buyer privacy, and direct dealer purchase.
- Buyer, dealer, and admin journeys with trust and privacy guidance.

The seeded catalog currently contains 46 models from 12 brands. Catalog prices are manufacturer reference values; on-road figures are estimates, not dealer quotes. Catalog photo sources and licenses are listed at `/image-credits`.

## Technology

- Next.js App Router, React, and strict TypeScript
- Tailwind CSS v4 and Radix UI primitives
- PostgreSQL with Drizzle ORM; PGlite is the default local database
- Zod validation, React Hook Form, and TanStack Query
- Vitest, Playwright, and axe-core
- pnpm workspaces

## Run locally

### Requirements

- Node.js 22 or newer
- pnpm 10

### Setup

```powershell
pnpm install
Copy-Item .env.example .env
pnpm db:migrate
pnpm db:seed
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). The default `.env.example` uses persisted PGlite data in `db/.local-pgdata`, so Docker or Supabase is not required for local development.

`pnpm db:seed` is for a local or disposable database: it truncates and recreates application data with the MMR demo catalog and pool fixtures. **Do not run it against a shared or production database.** Never put real credentials in `.env.example`; local `.env` is ignored by Git.

## Common commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Start the web app in development mode |
| `pnpm build` | Build the production app |
| `pnpm start` | Serve the production build |
| `pnpm lint` | Run ESLint with warnings treated as errors |
| `pnpm typecheck` | Run the TypeScript check |
| `pnpm test` | Run unit and domain tests |
| `pnpm test:coverage` | Run tests with coverage |
| `pnpm test:raw-phone` | Check the raw-phone access guard |
| `pnpm test:rls` | Run row-level security integration tests |
| `pnpm e2e` | Run Playwright and accessibility flows |
| `pnpm db:migrate` | Apply database migrations |
| `pnpm db:seed` | Reset and seed local application data |
| `pnpm db:up` | Start the optional local PostgreSQL container |
| `pnpm db:down` | Stop the optional local PostgreSQL container |

The PostgreSQL container uses development-only credentials from `docker-compose.yml`. Configure `DATABASE_URL` for it before running database commands; the default local setup uses PGlite.

## Repository layout

```text
apps/web/       Next.js application, API routes, UI, and domain logic
db/             SQL migrations and local seed scripts
e2e/            Playwright browser tests
docs/docs/      Product requirements, architecture, design, and security guidance
docs/ops/       Operations runbook and incident guidance
references/     Competitor research and product references
prompts/        Project workflow prompts
scripts/        Repository checks and utilities
```

`AGENTS.md`, `CLAUDE.md`, and `GEMINI.md` carry the same project guardrails for different coding-agent tools; they are kept intentionally.

## Product and engineering references

- [Product requirements](docs/docs/02-PRD.md)
- [Functional requirements](docs/docs/03-requirements.md)
- [Architecture and stack](docs/docs/05-architecture-and-stack.md)
- [Design system](docs/docs/07-design-system.md)
- [Security and privacy playbook](docs/docs/14-security-privacy-playbook.md)
- [Operations runbook](docs/ops/runbook.md)
- [Competitor research](references/competitors.md)

## Privacy and safety

- Never create buyer WhatsApp groups; WhatsApp notifications are one-to-one from the official account.
- Buyer phone numbers are revealed only through the consented, audited contact-reveal flow.
- Dealers cannot see other dealers' bids or unrelated buyer lists.
- Keep service-role keys and real credentials out of client code and source control.
- Maintain row-level security on database tables and test access policies.
- Do not send PII or OTPs to logs, analytics, or error reports.

See the [security and privacy playbook](docs/docs/14-security-privacy-playbook.md) before changing data flows.
