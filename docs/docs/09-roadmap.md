# 09 — Roadmap, Epics, Tasks

Assume 1 founder + AI agents. Times are targets, not promises.

## Phase 0 — Research & validation (week 0-1)
- E0.1 Teardowns of all references (docs/08) + synthesis.
- E0.2 Wireframes for 6 key screens (Figma or hand-coded HTML).
- E0.3 Landing page + waitlist (buyer and dealer forms). Goal: 100 buyer signups, 5 dealer conversations in the Mumbai Metropolitan Region.
- E0.4 Pick brand name, domain, logo (simple wordmark).
- Exit: 5 dealers verbally willing to bid; 50 interested buyers for one model.

## Phase 1 — MVP (week 2-7)
**E1 Foundation:** repo, CI, lint/type/test, env validation, Supabase project, Drizzle migrations, seed script, design tokens, base components.
**E2 Auth & profiles:** phone OTP, roles, RLS, consent capture. (FR-001..003)
**E3 Catalog:** brands/models/variants/prices admin CRUD, public model pages, budget search. Seed 8 brands, 15 models, and Mumbai Metropolitan Region pricing. (FR-010..012)
**E4 Pools:** create/join/leave, pool page, progress, share link, state machine + jobs, audit log. (FR-020..023) Unit tests first.
**E5 Dealers:** application, docs upload, admin verification, portal demand list. (FR-030, 031)
**E6 Bids:** sealed bid form with on-road calculator, validation, edit/withdraw. (FR-032, 033)
**E7 Ranking & award:** ranking engine, compare screen, accept flow, contact unlock. (FR-034, 035, 040)
**E8 Notifications:** WhatsApp/SMS/email adapters, templates, preferences. (FR-050, 051)
**E9 Admin:** queues, moderation, weights, exports. (FR-060..064)
**E10 Content & trust:** home, how it works, for dealers, FAQ, trust, privacy, terms. (FR-070)
**E11 Hardening:** security review, rate limits, a11y, perf, E2E, error tracking, backups.
- Exit: 1 live pool end-to-end with real dealers (even if manual follow-up).

## Phase 2 — Money & trust (week 8-12)
- E12 Refundable token via compliant provider flow (see docs/10) (FR-024)
- E13 Delivery proof + dealer success-fee invoicing (FR-041)
- E14 Reviews + dealer ratings feed ranking (FR-042)
- E15 Offer letter PDF (FR-043), referrals, buyer KYC-lite
- Exit: 25 delivered cars; measured savings.

## Phase 3 — Scale (month 4+)
Finance and insurance partners, exchange (Cars24-style API/partner), corporate/society groups, more cities, PWA push, Hindi, EV-specific content, guides/SEO engine.

## Task format for agents
```
ID: E4-T3
Goal: implement pool state machine
Files: lib/domain/pool-state.ts, pool-state.test.ts
Reqs: FR-023
AC: all transitions table-tested; invalid transitions throw typed errors
Done when: lint/type/test pass; PR description lists reqs covered
```

## Definition of done
Reqs referenced, tests written, states handled (loading/empty/error), a11y checked, design-system compliant, docs updated, no TODOs left unlinked to an issue.

## Addendum
Week-by-week schedule, long-lead items, and go-live checklist: `docs/12-end-to-end-plan.md`. Privacy layer epic **E7b** (reveal service, masking, consents, honeytokens, Q&A) is mandatory before any real buyer joins.
