# Prompt 03 — Domain logic first (Epics E4, E6, E7 core)

Read docs/02 section 3, docs/03 (FR-023, FR-032, FR-034).

Implement as pure, framework-free TypeScript in lib/domain with exhaustive unit tests (table-driven):
1. pool-state.ts: transition(pool, event, now). Events: OPEN, JOIN, LEAVE, TIME_TICK, START_BIDDING, AWARD, CONFIRM, FULFIL, CANCEL. Typed errors for invalid transitions.
2. bid-validation.ts: tiers monotonic and within caps, required line items, validity dates, attestation.
3. ranking.ts: rankBids(bids, weights, poolSize) returning score breakdown; ties by earlier submission; deterministic.
4. pricing.ts: on-road estimate builder with versioned state rule tables (mark rates VERIFY).

No UI yet. Report coverage. 100% branch coverage on these four files.
