# Teardown: Groupify
URL: https://groupify.co.in · date: 2026-12-13 · source: docs/04 + user notes + search_web
Visual capture status: [VERIFY — live screenshot capture blocked; Chrome remote debugging (`DevToolsActivePort`) unavailable on host]

## 1. Observed Market & Model Profile
- **Focus:** Budget-first pooled car buying; live in Ahmedabad, with Mumbai/Delhi NCR/Bangalore/Hyderabad marked "soon".
- **Pricing:** Free to join (₹0 buyer cost, zero deposit lock-in).

## 2. Key Flows & UX Observations
- **Buyer flow (3 steps):**
  1. Set budget using interactive Budget Explorer (grounded in estimated on-road prices).
  2. Pick matching model/variant and join forming buyer group.
  3. Quick sign-in and coordinate updates via WhatsApp groups.
- **Strength:** Budget-first onboarding lowers cognitive friction for buyers who know their ₹12L–₹18L budget before locking onto a single trim.

## 3. Take / Avoid / Differentiate
- **Take:**
  - Above-the-fold Budget Slider filtering models by *on-road* estimate (not misleading ex-showroom prices).
  - Zero-commitment / ₹0 buyer cost clarity before pool lock.
- **Avoid:**
  - Routing buyers into WhatsApp group chats, which exposes member phone numbers to competitors, brokers, and spammers (`docs/14`).
  - Listing too many cities as "Coming soon" with single-city supply.
- **Differentiate:**
  - App-hosted anonymised pools + 1:1 official WhatsApp notifications + anonymised per-pool Q&A (`FR-086`).
  - Sealed dealer reverse-bidding with monotonic volume discount brackets (`bid_tiers`).
