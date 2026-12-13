# 15 — How We Beat the Competitors (Ideas and Problem/Solution Map)

## A. What current competitors do poorly
1. Funnel into WhatsApp groups: numbers exposed, poaching, spam (solved in docs/14).
2. Vague "save up to X%" claims, no itemised on-road price.
3. Thin supply: few verified dealers, no proof of real deals.
4. Multi-category dilution (cars + property + appliances) = no depth.
5. Template-looking UI, weak trust signals, no real data.
6. No post-purchase loop (delivery proof, reviews, service).
7. Single-region, no density.

## B. Product ideas (ranked by impact vs effort)
| # | Idea | Why it wins | Phase |
|---|---|---|---|
| 1 | **Privacy-first pooling** (no groups, masked calls, honeytokens) | Trust + differentiator marketing: "Your number is never shared in a group" | P1 |
| 2 | **Itemised on-road bids** with side-by-side compare | Nobody does this well; kills hidden charges | P1 |
| 3 | **Fair Price Meter**: our computed on-road estimate vs each bid | Instant credibility; helps buyers judge | P1 |
| 4 | **Verified Savings Ledger**: public anonymised results (model, city, saving vs best walk-in quote) | Proof replaces claims; SEO + PR | P2 |
| 5 | **Flexible pools**: segment/budget pools ("compact SUV under ₹12 lakh") that dealers bid per-model | Fills pools faster than single-variant pools | P1-P2 |
| 6 | **Best-and-final round**: one extra round where dealers may improve bids after seeing only their rank (not others' prices) | More discount, sealed integrity | P2 |
| 7 | **Month-end pools** aligned with dealer targets | Dealers bid sharper at month/quarter end | P1 |
| 8 | **Soft commit + guaranteed floor**: if pool misses min size, buyer still gets the best individual quote | Reduces churn from failed pools | P2 |
| 9 | **Refundable token** (escrow via compliant partner) | Filters tire-kickers, protects buyers | P2 |
| 10 | **Dealer scorecards** (delivery SLA, complaint rate, accessory-pushing score) | Behavioural pressure toward fair play | P2 |
| 11 | **Corporate/society/alumni pools** with verified group admin | Ready-made demand, B2B2C | P3 |
| 12 | **Finance + insurance marketplace** with transparent partner quotes, no forced tie-ins | Revenue + value | P3 |
| 13 | **Exchange integration** (partner) | Cars24-style convenience | P3 |
| 14 | **EV module**: subsidy/incentive calculator, charger bundle, running-cost compare | Growing segment | P3 |
| 15 | **Programmatic SEO**: accurate on-road calculators per city x model | Organic demand engine | P2 |
| 16 | **Vernacular UI** (Hindi, Marathi, Gujarati) | Reach beyond English | P3 |
| 17 | **Dealer tools**: demand forecast, volume visibility, CRM/CSV of awarded buyers only | Dealer stickiness | P2 |
| 18 | **Post-purchase loop**: delivery checklist, service reminders, referral reward | Retention + viral | P3 |

### AI-assisted features (add where they genuinely help, not as gimmicks)
- Car recommender from budget, family size, usage, city (grounded in our catalog, no hallucinated specs).
- Bid explainer: plain-language summary of why bid A beats bid B, with the score breakdown.
- Bid anomaly/fraud detection: unusual accessory loading, mismatch vs fair-price meter, collusion patterns.
- Support assistant for FAQs with strict retrieval from our docs.
- Dealer-side: draft bid suggestions from historical winning ranges (human approves).

## C. Problem -> Solution map
| Problem | Solution |
|---|---|
| Cold start: no dealers, no buyers | Dealers first (fee waived for first 3 deliveries); one city, one model; corporate/society pools to seed demand |
| Dealers bypass platform after intro | Buyer-confirmed award flow, delivery proof ties fee, platform delivers value dealers can't (volume, trust); contract penalties; honeytokens |
| Buyers leak to competitor/dealer directly | Anonymity until confirm; masked calling; no WhatsApp groups |
| OEM/dealer network objects to pooled discounts | Position as volume programme; dealers decide bids; start with dealers who already discount at month-end; legal check |
| Pools don't fill | Flexible/segment pools, month-end timing, soft commit, referral links, lower min size (3-5) |
| Buyers ghost after award | Refundable token (P2), confirmation deadline, waitlist from losing pools |
| Dealer hidden charges post-award | Itemised snapshot, attestation, offer letter PDF, reviews, penalties |
| Fake/competitor accounts | Verification, OTP, anomaly detection, scoped data |
| Price staleness | Versioned price tables, admin update workflow, bid validity dates |
| Spam/SMS pumping costs | Turnstile, per-number caps, spend alarms, +91 only |
| Looks vibe-coded | Design system doc, review gates, real data, wireframe-first |
| Legal/regulatory uncertainty | Lead-gen posture, no money in MVP, lawyer review, VERIFY list |
| Solo founder bandwidth | Narrow scope, AI agents with tight prompts, concierge ops before automation |

## D. Positioning lines to test
- "Buy together. Your number stays yours."
- "Every bid itemised. No surprises at delivery."
- "Verified dealers. Verified savings."

## E. Experiments (first 90 days)
1. Landing A/B: budget-slider hero vs model-search hero.
2. Min pool size 3 vs 5 vs 8: fill rate and dealer bid rate.
3. Best-and-final round on/off: average discount.
4. Masked call vs consented direct reveal: dealer contact rate and buyer satisfaction.
5. Month-end vs mid-month pools: discount depth.
