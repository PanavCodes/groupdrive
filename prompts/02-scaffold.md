# Prompt 02 — Scaffold (Epic E1)

Read CLAUDE.md, docs/05, docs/06, docs/07.

Create the monorepo/app per docs/05: Next.js App Router + TS strict, Tailwind v4, shadcn/ui, Drizzle, Supabase local config, Zod env validation, Vitest, Playwright, ESLint, Prettier, Husky pre-commit (lint, typecheck), GitHub Actions CI.

Then:
- Implement design tokens from docs/07 (light + dark) and base components in the stated order.
- Migrations for the schema in docs/06 (Phase 1 tables only).
- db:seed script: 1 launch-market city record (Mumbai), 8 brands, 15 models across the Mumbai Metropolitan Region with variants and city ex-showroom prices from OEM public brochures (placeholder values must be clearly marked and easy to replace), 4 demo dealers, 3 demo pools in different states.
- A /styleguide route showing all components and states.

Definition of done: pnpm lint && pnpm typecheck && pnpm test pass; styleguide reviewed at 360/768/1280; a11y clean.
