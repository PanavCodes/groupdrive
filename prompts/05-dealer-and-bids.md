# Prompt 05 — Dealer portal and bids (Epics E5, E6, E7)

Read docs/02 sections 3 and 5, docs/03, docs/06 RLS summary.

Build: dealer application + doc upload (signed URLs), admin verification queue, dealer portal demand list, sealed bid form with live on-road calculator (uses lib/domain/pricing + bid-validation), edit/withdraw until bidding closes, buyer ranked-bid compare screen (up to 3 columns), accept flow, contact unlock after confirmation.

Enforce RLS and test it: a dealer must never read another dealer's bid; buyers must not see bids before awarded. Write DB-level tests for this.
