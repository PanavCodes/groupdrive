# CLAUDE.md — Agent rules for GroupDrive (repo codename: Convoy)

## Product in one line
Group car buying marketplace for India. Buyers pool around a model+city, verified dealers submit sealed bids, best on-road price wins. Cars only. Buyer free; dealer pays success fee.

## Source of truth
`docs/02-PRD.md` > `docs/03-requirements.md` > everything else. If docs conflict, stop and ask. Never invent features outside the PRD.

## Stack (do not change without asking)
Next.js (App Router) + TypeScript strict, Tailwind v4, shadcn/ui (Radix), Postgres (Supabase), Drizzle ORM, Zod, TanStack Query, React Hook Form, Vitest + Playwright. pnpm. Deploy on Vercel. See `docs/05-architecture-and-stack.md`.

## Privacy rules (non-negotiable, see docs/14)
- Never create or link WhatsApp groups with buyers. WhatsApp is 1:1 notification from the official number only.
- Never display, log, export, or send a buyer phone number except through the consented, audited contact-reveal path.
- Dealers never see other dealers' bids or any buyer list beyond their own awarded buyers.
- No service-role DB key in client code. RLS on every table, with tests.
- No PII or OTPs in logs, analytics events, or error reports.

## Commands
- `pnpm dev`, `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm e2e`, `pnpm db:migrate`, `pnpm db:seed`
- Before declaring done: lint + typecheck + test all pass.

## Hard rules
1. TypeScript strict. No `any`. Zod-validate every API input and env var.
2. All money in integer paise. Format with `Intl.NumberFormat('en-IN')`; display lakh/crore.
3. No secrets in code. `.env.example` only.
4. No scraping competitor or car-data sites. Car catalog is seeded from OEM public brochures by hand (`db/seed`).
5. Do not copy competitor copy, logos, images, or code. Structure and UX patterns only. See `docs/08`.
6. Platform never holds buyer money in MVP. Token deposits go through the payment partner's escrow flow only (Phase 2). See `docs/10`.
7. Every screen needs loading, empty, error, and success states. No lorem ipsum, no placeholder stock photos.
8. Mobile-first. Test at 360px, 768px, 1280px.
9. Accessibility: WCAG 2.2 AA, keyboard navigable, visible focus, labels on every input.
10. Follow `docs/07-design-system.md` strictly. Use design tokens, never hard-coded colors or spacing.
11. Small commits, conventional commit messages, one epic per branch.
12. Write tests for pricing, bid-ranking, and pool state machine logic before the UI.

## Anti vibe-code checklist (run before every PR)
- [ ] No purple/blue gradient hero, no glassmorphism, no emoji as icons
- [ ] One type pair, one accent color, a real neutral scale
- [ ] Spacing from the 4px scale only
- [ ] Real copy written for the product, not filler
- [ ] Realistic seeded data (real models, real city dealers named generically)
- [ ] No component that exists only to look busy
- [ ] Lighthouse mobile: perf >= 90, a11y >= 95

## When unsure
Ask. Prefer deleting scope over adding scope.

## Doc map
docs/12 end-to-end plan, docs/13 infra, docs/14 security/privacy, docs/15 differentiators.
