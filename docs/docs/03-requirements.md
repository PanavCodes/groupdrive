# 03 — Requirements

IDs are stable; reference them in commits and PRs. Priority: M = must (MVP), S = should (P2), C = could (P3).

## Functional
### Auth & profiles
- FR-001 M Phone OTP signup/login (India +91). AC: OTP 6 digits, 5 min expiry, 5 attempts/hour, resend after 30s.
- FR-001a M Secondary auth methods (Email/Phone + Password via salted scrypt hash; Google OAuth 2.0 + PKCE). Accounts created via email/Google must verify a +91 mobile via OTP before joining a pool or confirming an award.
- FR-002 M Buyer profile: name, city, optional email. Public display = first name + last initial only.
- FR-003 M Roles: buyer, dealer, admin via RBAC; enforced in DB row-level security and API.

### Catalog
- FR-010 M Admin CRUD brands, models, variants (ex-showroom by city, fuel, transmission, seating, segment).
- FR-011 M Public model pages: specs, variants, price range, open pools for the model.
- FR-012 M Budget search: slider on on-road estimate -> models in range.

### Pools
- FR-020 M Buyer can create pool if none open for same city+model+variant-set; else join existing.
- FR-021 M Join/leave until `locked`. One active membership per buyer per model.
- FR-022 M Pool page: progress bar to `min_size` and `target_size`, countdown, member count, activity feed (anonymised), share to WhatsApp.
- FR-023 M Automatic state transitions via scheduled jobs; idempotent; audit logged.
- FR-024 S Refundable token (P2).

### Dealers & bids
- FR-030 M Dealer application with document upload; admin approve/reject with reason.
- FR-031 M Dealer sees only pools matching city and brand authorisation.
- FR-032 M Sealed bid form per FR in PRD §3; server validates monotonic tiers and required breakdown.
- FR-033 M Dealers cannot see other dealers' bids at any time.
- FR-034 M Ranking engine (pure function, unit tested) produces ordered bids with score breakdown.
- FR-035 M Buyers see ranked bids at `awarded`, compare up to 3 side-by-side.

### Booking & fulfilment
- FR-040 M Buyer confirms award; dealer contact unlocks only after confirmation.
- FR-041 M Buyer uploads delivery proof; admin or dealer-confirm flow marks fulfilled.
- FR-042 S Ratings and reviews, only from fulfilled buyers.
- FR-043 S Offer letter PDF with bid snapshot.

### Notifications
- FR-050 M Events -> WhatsApp (template), SMS fallback, email: pool joined, pool 50%/100%, locked, bid received count (not content), awarded, reminders.
- FR-051 M User notification preferences and unsubscribe.

### Admin
- FR-060 M Dealer verification queue. FR-061 M Pool moderation. FR-062 M Ranking weights config. FR-063 M Audit log. FR-064 M CSV exports.

### Content/SEO
- FR-070 M Static pages: how it works, for dealers, FAQ, trust & safety, privacy, terms.
- FR-071 S Blog/guides (on-road price breakdown, insurance, RTO by state).

## Non-functional
- NFR-001 Performance: LCP < 2.5s on 4G mobile, CLS < 0.1.
- NFR-002 Availability: 99.5% MVP.
- NFR-003 Security: OWASP ASVS L1, rate limits, CSRF, secure headers, signed upload URLs, PII encrypted at rest (provider-level), secrets in env.
- NFR-004 Privacy: DPDP Act 2023 aligned: consent capture, purpose limitation, deletion on request, data minimisation, grievance contact.
- NFR-005 Accessibility: WCAG 2.2 AA.
- NFR-006 i18n-ready: English first; Hindi copy-ready via message catalog; INR/lakh formatting.
- NFR-007 Observability: structured logs, error tracking, product analytics with PII scrubbed.
- NFR-008 Testing: unit for pricing/ranking/state machine (100% branch), E2E for buyer and dealer happy paths.
- NFR-009 Data: daily backups, migrations versioned, seed script reproducible.

## Acceptance example (FR-032)
Given a verified dealer in Mumbai authorised for Brand X and a pool in `bidding`
When they submit a bid with non-monotonic tier discounts
Then the API returns 422 with field-level errors and nothing is stored.

## Privacy and security requirements (added; see docs/14)
- FR-080 M No phone numbers shown in any buyer-facing or dealer-facing list. Buyers appear as anonymised handles.
- FR-081 M Contact reveal only after buyer confirms award AND grants per-dealer consent; logged in `contact_reveals` (who, whom, when, reason).
- FR-082 M Masked calling via virtual number bridge for dealer-buyer calls (provider adapter); real number hidden by default.
- FR-083 M Reveal rate limits per dealer; no bulk export of buyer data for dealers.
- FR-084 M Honeytoken canary contacts per dealer; leak alert workflow in admin.
- FR-085 M `consents` ledger: purpose, version, timestamp, IP hash; withdrawal supported.
- FR-086 M In-app per-pool Q&A thread with anonymous handles replaces any group chat; moderated.
- FR-087 M Share links open anonymised pool page; no member identities.
- FR-088 M Bot protection (Turnstile) on signup, OTP, join; OTP spend caps and +91-only.
- FR-089 M Dealer and admin TOTP 2FA.
- FR-090 S Dealer scorecards and penalty workflow for policy violations.
- FR-091 M Data deletion and export request flow; grievance contact.
- NFR-010 RLS test suite covering every role x table x operation runs in CI and blocks merge on failure.
- NFR-011 Backups encrypted offsite; monthly restore drill logged.
