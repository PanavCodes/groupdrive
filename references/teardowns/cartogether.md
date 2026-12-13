# Teardown: CarTogether
URL: https://cartogether.in · date: 2026-12-13 · source: docs/04 + user notes + search_web
Visual capture status: [VERIFY — live screenshot capture blocked; Chrome remote debugging (`DevToolsActivePort`) unavailable on host]

## 1. Observed Market & Model Profile
- **Focus:** New cars & EVs in Delhi NCR (`cartogether.in`).
- **Mechanism:** Buyers join verified vehicle-specific groups; once a group reaches critical mass, authorised dealerships submit structured quotations; transactions and payments happen directly between buyer and dealer.
- **Traction observed (2026-12-13):** ~1 active group and ~1 verified buyer visible on homepage (`docs/04`).

## 2. Key Flows & UX Observations
- **Buyer flow:** Select model/city group -> verification step (intended to filter tire-kickers so dealers quote seriously) -> await dealer bids -> direct dealership booking/payment.
- **Core promise:** Verified-buyer leverage + direct showroom safety (manufacturer warranty and direct invoicing intact).

## 3. Take / Avoid / Differentiate
- **Take:**
  - Verified buyer & verified dealer framing so dealers treat pools as high-intent wholesale blocks rather than cold leads.
  - Explicit "buy direct from authorised dealer" trust guarantee (no middleman escrow risk in MVP).
- **Avoid:**
  - Thin social proof (showing an empty site with 1 buyer damages credibility — launch city-dense in the Mumbai Metropolitan Region with realistic seeded pilot demand and transparent pool counts).
  - Unstructured dealer quote presentation.
- **Differentiate:**
  - Full itemised on-road price breakdown (`ex_showroom`, `rto`, `insurance`, `tcs`, `handling`, `fastag`, `accessories`) with a no-hidden-charges attestation.
  - Built-in Fair Price Meter and weighted side-by-side ranking instead of plain text quotes.
