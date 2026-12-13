# Teardown: HiveKaro
URL: https://hivekaro.com/how-it-works/ · date: 2026-12-13 · source: docs/04 + user notes + search_web
Visual capture status: [VERIFY — live screenshot capture blocked; Chrome remote debugging (`DevToolsActivePort`) unavailable on host]

## 1. Observed Market & Model Profile
- **Focus:** Vehicle-only community marketplace (piloted in cities like Raipur) centered on anonymous buyer demand and blind dealer quotes.

## 2. Key Flows & UX Observations
- **Privacy posture:** Buyers pool demand anonymously without exposing phone numbers to showroom reps upfront.
- **Dealer mechanic:** Verified dealerships submit blind quotations against aggregate demand.

## 3. Take / Avoid / Differentiate
- **Take:**
  - Anonymous buyer handles (`Buyer #4821 · Mumbai`) until explicit buyer confirmation at award.
  - Sealed / blind dealer quotes where competing showrooms cannot undercut by Rs 1,000 after peeking at rival offers.
- **Avoid:**
  - Vague pricing summaries without line-item accountability or clear dealer verification rules.
- **Differentiate:**
  - Auditable single contact-reveal pipeline (`lib/privacy/reveal.ts`), consented per-dealer sharing, masked-call provider adapter, and per-dealer honeytoken canaries (`docs/14`).
  - Pure deterministic `ranking.ts` score breakdown (`70% price / 15% SLA / 10% rating / 5% freebies`) visible at award.
