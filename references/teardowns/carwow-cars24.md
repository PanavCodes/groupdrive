# Teardown: Carwow (UK) & CARS24 New Cars (UX Bar)
URLs: https://www.carwow.co.uk · https://www.cars24.com/new-cars/ · design bars: stripe.com / zerodha.com / linear.app
Date: 2026-12-13 · source: docs/04 + docs/07 + search_web
Visual capture status: [VERIFY — live screenshot inspection pending Chrome remote debugging]

## 1. Carwow (UK) Mechanics to Emulate
- **Structured comparison matrix:** Cap visible comparison columns cleanly (up to 3 side-by-side bids in Convoy per `FR-035`) with column parity and clear best-value row indicators.
- **Price anchoring:** Show saving directly against standard RRP / Convoy Fair On-Road Estimate (`Fair Price Meter`) so buyers immediately see genuine savings rather than percentage hype.
- **Multi-attribute scoring:** Combine net on-road price with delivery lead time, dealer review rating, and included accessories/freebies instead of hiding trade-offs.
- **Protected messaging until commit:** Buyers review offers anonymously before sharing direct phone access.

## 2. CARS24 New Cars Mechanics to Emulate
- **Faceted buyer filtering:** On-road price range + city selector + brand + body type + fuel + transmission filters without layout clutter.
- **Ex-showroom vs City On-Road clarity:** Always show both clearly and keep city RTO/TCS calculations transparent.
- **Exchange / Finance readiness cue (informational in MVP):** Capture whether buyers want exchange valuation or dealer finance quotes as aggregate pool demand signals without building full loan underwriting in MVP.

## 3. Stripe / Zerodha Visual Restraint Applied (`docs/07`)
- Warm neutral paper canvas (`#FAFAF7`), crisp hairline borders (`#E6E4DE`), single trustworthy emerald accent (`#0F6B4F`), strict tabular numerals (`tabular-nums`), and calm whitespace over marketing hype.
