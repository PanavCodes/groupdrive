# Prompt 08 — Privacy layer (Epic E7b) — required before any real user

Read docs/14, docs/03 (FR-080..091), docs/06 additional tables, CLAUDE.md privacy rules.

Implement:
1. Encrypted phone storage + HMAC lookup; one service `lib/privacy/reveal.ts` as the only code that can decrypt a buyer phone.
2. Consent capture UI + `consents` ledger; per-dealer contact-sharing consent at award confirmation.
3. Contact reveal flow with audit rows, rate limits, and masked-calling adapter (mock provider locally, Exotel/Knowlarity adapter behind an interface).
4. Honeytoken generation per dealer + admin alert when triggered.
5. Per-pool Q&A thread with anonymous handles and moderation.
6. Remove/forbid any WhatsApp group links; WhatsApp only via 1:1 Cloud API template sends.
7. RLS tests proving: dealers cannot read other dealers' bids or any buyer phone before consented reveal; buyers cannot read other buyers' identities.
Add lint rule or test that fails if a raw phone is selected outside lib/privacy.
