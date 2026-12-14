# 02 — Product Requirements Document

Version 0.1 · Owner: founder · Status: build-ready for MVP

## 1. Objectives
- O1: Prove buyers will commit to pools and dealers will bid (Mumbai Metropolitan Region MVP).
- O2: First 25 delivered cars within 90 days of launch.
- O3: Average verified saving vs best walk-in quote >= 3% of ex-showroom (measured via buyer-uploaded quotes).

## 2. Roles
Buyer · Dealer (sales manager + staff) · Admin (ops) · Visitor.

## 3. Core concept: Deal Pool
Fields: city, brand, model, allowed variants, fuel/transmission filters, color preferences (informational), `target_size`, `min_size`, `max_size`, `opens_at`, `closes_at` (default 14 days), state.

### State machine
`draft -> open -> locked -> bidding -> awarded -> booking -> fulfilled`
plus `cancelled`, `expired`.
- `open`: buyers join. Visible publicly (buyer names hidden).
- `locked`: pool closed or `min_size` reached at deadline; member list frozen.
- `bidding`: dealers (verified, in city, brand-authorised) submit sealed bids for 72h.
- `awarded`: ranking computed; top bid(s) shown; buyers confirm within 48h.
- `booking`: each buyer books with winning dealer directly; token (Phase 2) adjusts into booking.
- `fulfilled`: delivery confirmed by buyer upload (invoice/delivery photo) -> triggers dealer success fee.
- `expired`: `min_size` not reached; refunds if token exists.

### Tiered bids
Dealer bids per size tier: e.g. 5-9 buyers: Rs X off; 10-19: Rs Y off; 20+: Rs Z off. Tiers must be monotonic.

### Bid contents (all required)
Ex-showroom price, discount, itemised on-road breakdown (RTO, insurance, TCS, handling, fastag, accessories included/excluded), free extras, delivery SLA in days, validity, terms. Hidden charges clause: dealer attests no additional mandatory charges.

### Ranking
Score = lowest all-in on-road price (weight 70) + delivery SLA (15) + dealer rating (10) + freebies value (5). Weights editable by admin; shown to buyers. Ties -> earlier submission.

## 4. Buyer journey
1. Landing -> "Find your car" (budget slider or model search).
2. Pick model/variants/city -> see matching open pools, or start one.
3. Account login/signup via Phone OTP, Email/Phone + Password, or Google OAuth (name, city; `+91` phone OTP verification required before joining a pool or confirming an award). Buyer identity hidden from dealers.
4. Join pool; optional share link to invite friends (referral tracking).
5. Dashboard: pool progress, countdown, timeline.
6. Bids revealed at `awarded`; compare side by side; accept.
7. Dealer contact unlocks; book; upload invoice on delivery; rate dealer.

## 5. Dealer journey
1. Apply: GST, dealership authorisation letter, address, brands, contact. Admin verifies.
2. Portal: open pools in their city and brands, demand heat (size, variants, timelines).
3. Submit sealed bid (cannot see other bids). Edit until bidding closes.
4. If awarded: see buyer list (name, phone) only after buyer confirms.
5. Mark booked/delivered; success fee invoiced monthly.

## 6. Admin
Verify dealers, moderate pools, edit catalog, override ranking, dispute handling, exports, audit log.

## 7. Monetisation
- Dealer success fee: flat Rs per delivered car (starting Rs 3,000-5,000; test).
- Phase 3: finance/insurance referral commissions, exchange leads.
- Never mark up price. Buyer pays Rs 0.

## 8. Scope by phase
- **MVP (P1):** catalog, pools, join, dealer onboarding, sealed bids, ranking, notifications (WhatsApp/SMS/email), admin console, trust pages.
- **P2:** refundable token via payment partner, offer letter PDF, reviews, referrals, buyer KYC-lite.
- **P3:** finance, insurance, exchange; corporate/society groups; multi-city; PWA push.

## 9. Success metrics
Pools opened, join conversion, pool fill rate, dealer bid rate, time to award, award-to-booking conversion, deliveries, NPS, verified savings.

## 10. Open questions (decide before P2)
Token amount; payment partner and escrow structure; OEM/dealer-network discount policy pushback; GST treatment of success fee. See `docs/10`.
