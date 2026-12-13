# 10 — Trust, Safety, Legal (not legal advice; consult a lawyer before launch)

## Trust model
- Dealers: GST verification, OEM authorisation letter, physical address, 1 reference call, admin approval. Suspend on complaints.
- Buyers: phone OTP; pool membership limited per model; delivery proof for reviews.
- Bids: itemised, immutable after bidding closes, snapshotted for offer letter. No-hidden-charges attestation; violations = dealer penalty.
- Buyer anonymity: dealers see counts and variant mix only until buyer confirms.

## Money handling
- MVP: platform takes **no** buyer money.
- Token deposits (P2): use a payment provider's compliant flow. Holding or settling third-party funds can trigger RBI payment-aggregator / escrow rules. **VERIFY** with counsel and the provider (Razorpay/Cashfree) before building.
- Dealer fee: invoice monthly, GST-compliant. **VERIFY** treatment with a CA.

## Regulatory checklist (VERIFY each)
- Digital Personal Data Protection Act 2023: consent notices, purpose limitation, deletion, breach process, grievance officer.
- Consumer Protection Act 2019 and E-Commerce Rules 2020: marketplace disclosures, grievance redressal, no misleading claims.
- Motor vehicle sales are by authorised dealers; we are a lead/aggregation platform, not a seller. Terms must say so.
- Advertising: no unverified "save up to X%" claims; show verified past savings only.
- TRAI/WhatsApp: template approval, opt-in, DLT registration for SMS.
- GST on platform fees; company incorporation, trademark search for name.
- OEM/dealer-network discount policies: confirm dealers can lawfully offer pooled discounts.

## Abuse and fraud
| Risk | Control |
|---|---|
| Fake dealers | Docs + GST + call + manual approval |
| Bait-and-switch after award | Bid snapshot, itemised breakdown, buyer reports, penalty/suspension |
| Dealers colluding | Sealed bids, anomaly checks on bid patterns |
| Fake pool members | OTP, rate limits, one membership per model, admin review |
| Dealer going around platform to avoid fee | Delivery verification by buyer; fee tied to pool; make platform value (demand, trust) greater than fee |
| Data leakage | RLS, signed URLs, audit logs |

## Dispute process
Report button -> admin triage in 48h -> contact both sides -> outcome logged -> rating/suspension actions. Publish process on Trust page.

## Pages required before launch
Terms, Privacy, Grievance officer, Dealer agreement, How we make money, Verification policy.
