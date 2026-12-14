# 14 — Security & Privacy Playbook

Includes the **WhatsApp number-exposure problem**: many group-buying sites push interested buyers into WhatsApp groups. In a group, every member can see every other member's phone number. Anyone (a competitor, a dealer outside the deal, a spammer, a scraper) can join, harvest the numbers of warm buyers, and cold-call or poach them. We design this out.

## 1. The WhatsApp problem: what goes wrong
| Leak path | Impact |
|---|---|
| Public/semi-public group invite link | Competitor joins, scrapes all numbers |
| Dealers in the same group as buyers | Direct poaching, bypass of platform |
| Admin export of group members | Bulk list leak |
| Screenshots/forwards of member list | Uncontrolled spread |
| Numbers shared to unselected dealers | Spam calls, buyer trust loss |
Result: buyers get harassed, platform loses the deal, legal exposure under DPDP for disclosing personal data without consent.

## 2. Our solution: no member-visible WhatsApp groups
**Rule: the pool lives in our app. WhatsApp is a 1:1 notification channel from our official number only.**
1. **Pool container = app pool page.** Members shown as counts and anonymised handles ("Buyer #4821, Mumbai"). Never phone numbers.
2. **Invite = link, not group.** Share link opens our pool page; joining needs OTP. The page shows no member identities.
3. **WhatsApp Business API 1:1 messages** from the platform number (opt-in captured, approved templates): status updates, reminders. Each buyer sees only our number; other buyers' numbers never appear.
4. **Optional community layer = WhatsApp Channel (broadcast) or in-app Q&A**, not groups. Channel followers are not shown to each other (VERIFY current WhatsApp behaviour and any username/privacy changes before relying on it).
5. **In-app moderated Q&A thread per pool** (anonymous handles, dealer replies labelled) replaces group chat.
6. **Dealer contact only after buyer confirms the award**, with explicit per-dealer consent ("Share my number with X Motors for this purchase").
7. **Masked calling first:** dealer calls through a virtual number that bridges to the buyer (Exotel/Knowlarity/Ozonetel, VERIFY). Real number stays hidden until the buyer chooses to share or booking is confirmed. Calls logged (metadata only).
8. **Dealers never get bulk exports.** They see only their awarded buyers, one record at a time; every reveal is logged with who/when/why; reveal rate limited.
9. **Honeytokens:** seed each dealer's view with unique canary contacts (virtual numbers we control). If a canary gets spam calls or appears elsewhere, we know exactly which account leaked, suspend, and enforce penalties.
10. **Contractual teeth:** Dealer Agreement bans contacting buyers outside the awarded purchase, bans reselling data, defines penalties and termination; dealers are bound as recipients of personal data (VERIFY DPDP roles with counsel).
11. **Anti-poaching by design:** buyer identity hidden pre-award; only variant mix and counts shown to bidding dealers.

## 3. Competitor and scraper defence
- Pool pages public but anonymised; no enumerable sequential IDs (use opaque IDs/slugs).
- Rate limits per IP/device/account; Cloudflare WAF + Turnstile on signup, join, OTP.
- Detect abnormal behaviour: many pool views, joins that never confirm, accounts from datacenter IPs, repeated joins/leaves.
- Competitor posing as dealer: GST + OEM letter + call verification, manual approval, scoped data access.
- Competitor posing as buyer: OTP, join limits, no access to bids or buyer lists anyway, so little to steal.
- Pricing data: bids visible only to the pool's buyers post-award; dealers can't see each other's bids (RLS tested).
- Optionally watermark exported PDFs/offer letters per user.

## 4. Application security (OWASP ASVS L1 baseline)
- AuthN: +91 OTP with rate limits (per number, per IP, per device), short expiry, lockouts, no OTP in logs, SIM-swap aware (re-verify on sensitive actions), mandatory OTP+TOTP 2FA path for admin/dealer (zero password-only or Google-only admin/dealer login). Optional secondary buyer Password auth uses `scrypt` (`N=2^17, r=8, p=1`, per-user salt, min 10 chars, HIBP k-anonymity breached-password rejection), verified email tokens, short-lived single-use reset tokens revoking all sessions, uniform anti-enumeration errors, and isolated `auth_credentials` RLS/CI guard.
- Google OAuth 2.0: PKCE, `state`, `nonce`, full ID token (`iss`, `aud`, `exp`, `email_verified=true`) verification via vetted library (`arctic` + `jose`), lookup strictly by `(provider, subject)` in `auth_identities` without auto-merging onto phone accounts; verified `+91` OTP linking required before pool join/create/confirm.
- AuthZ: RBAC + RLS on every table; server-side checks, never trust client role; IDOR tests for every endpoint.
- Input: Zod on every route/action; parameterised queries only; output encoding; file type/size checks; antivirus scan for uploads (ClamAV/provider).
- Sessions: httpOnly, Secure, SameSite=Lax cookies; short-lived JWT + refresh rotation; logout everywhere.
- CSRF protection on mutations; strict CORS; CSP (nonce-based), HSTS, X-Content-Type-Options, Referrer-Policy, Permissions-Policy.
- Webhooks: verify signatures (WhatsApp, payments), replay protection, idempotency keys.
- Secrets: env only, rotate on staff change, scanning in CI (gitleaks), least-privilege API keys, separate keys per environment.
- Dependencies: Dependabot/Renovate, `pnpm audit`, lockfile, pin GitHub Actions by SHA.
- Supply chain: only well-known packages, review new ones.
- Uploads: private buckets, signed URLs (short expiry), randomised paths, no public dealer documents.
- Logging: structured, no PII/OTP/tokens; audit log for admin actions and every contact reveal.
- Admin: separate subdomain or path with IP allow-list optional, mandatory 2FA, action confirmation for destructive ops.
- Infra: Cloudflare in front, WAF managed rules, DDoS protection; DB not publicly writable except through the API/RLS; network restrictions where possible; least-privilege DB roles; no service-role key in the browser, ever.
- Backups: encrypted, offsite, restore-tested monthly.

## 5. Data protection (DPDP Act 2023 aligned, VERIFY with counsel)
- Consent: explicit, granular, logged (`consents` table: purpose, version, timestamp, IP hash). Separate consent for contact sharing with a specific dealer.
- Notice: plain-language privacy notice listing data, purpose, retention, recipients.
- Minimisation: collect name, phone, city; email optional; no ID documents from buyers in MVP.
- Retention: delete/anonymise inactive buyer data after defined period (e.g. 12-24 months, decide with counsel); keep invoices as tax law requires.
- Rights: access, correction, deletion requests handled via in-app form within defined SLA; grievance officer contact published.
- Children: 18+ only.
- Breach response: detect -> contain -> assess -> notify the Data Protection Board and affected users as required -> postmortem (runbook in `docs/ops/incident.md`).
- Vendors: DPAs with Supabase, Vercel, messaging providers; list sub-processors in privacy policy.
- Analytics: no phone/email in events; hash user ids.

## 6. Threat model summary (STRIDE-lite)
| Threat | Example | Control |
|---|---|---|
| Spoofing | Fake dealer | Verification flow, 2FA |
| Tampering | Edit bid after close | Immutable snapshot, state machine, DB constraints |
| Repudiation | Dealer denies bid | Signed/audited bid records |
| Information disclosure | Number harvesting | Sections 2 and 3 |
| DoS | OTP/SMS pumping | Rate limits, Turnstile, per-number caps, SMS budget alarms |
| Elevation | Buyer reads dealer data | RLS + tests |
| Fraud | Bait-and-switch, side deals | Itemised snapshots, verification, penalties |
| SMS pumping fraud | Bots trigger paid OTPs | Captcha before OTP, country allow-list (+91 only), daily spend caps |
| Credential stuffing | Reused/leaked password attacks | `scrypt` `N=2^17` per-user salt, HIBP k-anonymity leak block, per-IP & per-account attempt caps, generic 401 errors |
| Account-linking takeover | OAuth or unverified email auto-merged onto phone account | Match strictly by `(provider, subject)` in `auth_identities`, verify OIDC `email_verified=true` & `nonce`, forbid silent merge by email alone without OTP/re-auth, require OTP-verified `+91` phone at pool join |

## 7. Security tests required before launch
- RLS test suite (every role x table x operation).
- IDOR test per endpoint; automated with Playwright/API tests.
- OWASP ZAP baseline scan on staging.
- Rate-limit and OTP abuse tests.
- Dependency + secret scan in CI.
- Pen-test checklist run (prompt 91); consider external review before payments go live.

## 8. Incident runbook (outline, write in docs/ops)
Detect (alerts) -> triage severity -> contain (disable reveal endpoints, rotate keys, suspend dealer) -> investigate (audit log, honeytoken hits) -> notify (users, regulator as required, affected dealers) -> fix -> postmortem within 5 days.
