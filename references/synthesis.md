# Synthesis: Best-of-All Feature Matrix, Unified IA & Design Plan

Built from `docs/01`–`docs/15`, live competitor research, and teardowns in `references/teardowns/`.

## 1. Feature Decision Matrix (In-Scope MVP + Privacy Layer)

| Capability | Source Inspiration | Convoy Decision (MVP / P1 + E7b) |
|---|---|---|
| On-road budget slider hero & explorer | Groupify, CARS24 | **Ship in MVP (`FR-012`):** Interactive INR/lakh budget slider driven by `pricing.ts` city on-road rules (`Mumbai Metropolitan Region`), showing eligible models & open pools instantly. |
| Verified pools & direct showroom invoicing | CarTogether | **Ship in MVP (`FR-001`, `FR-030`):** +91 OTP buyers + GST/OEM-verified dealers; ₹0 paid to Convoy; direct booking at winning showroom. |
| Buyer anonymity & zero WhatsApp groups | HiveKaro, `docs/14` | **Ship in MVP (`FR-080`..`FR-087`):** Masked handles (`Buyer #4821 · Mumbai`), encrypted phones + `lib/privacy/reveal.ts`, 1:1 WhatsApp notification adapter, moderated in-app per-pool Q&A thread. |
| Monotonic reverse-auction discount tiers | AutoPool India, `docs/02` | **Ship in MVP (`FR-032`):** Dealers bid across buyer-count tiers (`bid_tiers`); server & pure domain engine enforce strict monotonicity (`discount` increases with `min_buyers`). |
| Itemised on-road breakdown & no hidden charges | Carwow, `docs/02` | **Ship in MVP (`FR-032`, `FR-035`):** `ex_showroom`, `rto`, `insurance`, `tcs`, `handling`, `fastag`, `accessory`, `warranty` + mandatory `no_hidden_charges_attested`. |
| Fair Price Meter (`estimate vs bid`) | Carwow, `docs/15` | **Ship in MVP (`lib/domain/pricing.ts`):** Compare every bid against Convoy's rule-based on-road benchmark and highlight savings/variance. |
| Deterministic 3-column `BidCompare` & ranking | Carwow, `docs/03` | **Ship in MVP (`FR-034`, `FR-035`):** Configurable score weights (`70/15/10/5`), per-row best highlight, sticky accept bar. |
| Aggregate variant/color/exchange demand mix | GroupMaker, CARS24 | **Ship in MVP:** Dealers see anonymised variant/fuel/color counts + optional self-insurance/exchange interest flags so quotes match inventory without exposing PII. |
| Month-end dealer cycle & segment context | GroupWe, `docs/15` | **Ship in MVP:** Pool cycle badges ("Month-End Window" vs standard 14-day window) + budget/body-type filtering across open pools. |
| Mobile low-friction join + 1-tap share link | SabMilo, `FR-022` | **Ship in MVP:** Sticky bottom CTA on mobile (`360px`), anonymized pool share URL with referral attribution (`referrals` table). |
| Per-dealer honeytokens & masked call adapter | `docs/14`, `FR-082`, `FR-084` | **Ship in MVP (`E7b`):** Virtual canary contacts per dealer + Exotel/Knowlarity adapter + reveal audit logs & rate limits. |
| Educational RTO/TCS/Insurance guides | HiveBuying, `FR-070`/`071` | **Ship in MVP:** Inline jargon explainers + `/faq`, `/guides/on-road-price`, `/how-it-works`, `/for-dealers`, `/trust`, `/verification`, `/pricing-model`, `/privacy`, `/terms`, `/grievance`. |
| Refundable token escrow / P2 payments | GroupCar, `docs/10` | **Deferred to P2 (`CLAUDE.md` rule 6):** Zero money held in MVP; transparent UI note explains future Razorpay escrow posture and 48h award confirmation window. |

## 2. Unified Information Architecture (Sitemap)

- **Marketing & Trust (`(marketing)`):**
  - `/` Home: Headline + single live/seeded Hero Pool example + above-the-fold On-Road Budget Slider CTA + 3-step explainer + Verified Savings Ledger sample + Trust strip + Dealer CTA + FAQ preview
  - `/how-it-works` · `/for-dealers` · `/trust` · `/verification` · `/pricing-model` · `/faq` · `/guides/on-road-price` · `/privacy` · `/terms` · `/grievance`
  - `/styleguide` (Design system living showcase with every component + loading/empty/error/success states)
- **Buyer App (`(buyer)`):**
  - `/cars` (Budget slider + city/brand/body-type/fuel/transmission explorer)
  - `/cars/[slug]` (Model detail: specs, variant matrix, city on-road estimate, active pools, "Start or Join Pool")
  - `/pools` (Browse open/bidding/awarded city pools + segment filters)
  - `/pools/[id]` (Pool progress to `min_size`/`target_size`, countdown, anonymised demand mix & activity feed, Fair Price Meter, anonymous Q&A thread, 1-tap share link, sticky mobile Join/Leave sheet, BidCompare when `awarded`, Award Confirm + explicit per-dealer consent + masked call/delivery proof)
  - `/login` (+91 Phone OTP + Turnstile hook + DPDP consent capture)
  - `/dashboard` (My pools, notifications preferences & unsubscribe, referrals, DPDP data export/deletion request)
- **Dealer Portal (`(dealer)/dealer`):**
  - `/dealer/apply` (GSTIN, OEM auth doc upload via signed/validated upload path, showroom city/brands)
  - `/dealer` (2FA-ready verified portal: matching city & brand open/bidding pools with anonymised variant mix, sealed tiered bid builder with live on-road calculator, edit/withdraw until close, awarded buyer consented reveal queue & masked-call log)
- **Admin Console (`(admin)/admin`):**
  - `/admin` (Dense keyboard-friendly workspace: dealer verification queue, catalog CRUD, pool state & moderation controls, ranking weights editor, honeytoken alert console, audit log viewer, CSV exports — never exposing unauthorized bulk PII)

## 3. Core Component Inventory (`docs/07` order)
1. **Primitives:** `Button`, `Input`, `Select`, `Slider`, `Badge`, `Card`, `Tabs`, `Dialog`/`Sheet`, `Toast`, `Table`, `Progress`, `Stepper`, `Skeleton`, `EmptyState`, `Avatar`, `VerifiedBadge`.
2. **Domain:** `PoolCard`, `PoolProgress`, `Countdown`, `PriceBreakdown`, `BidCompare`, `SavingsChip`, `FairPriceMeter`, `DealerCard`, `Timeline`, `BudgetExplorer`, `PoolQaThread`.

## 4. Open Items
- Live visual screenshots of external competitor domains require Chrome remote debugging (`chrome://inspect/#remote-debugging`); Playwright visual QA screenshots WILL run directly against our own app on `360px`, `768px`, and `1280px` (light & dark) in Step 8.
