# 12 — End-to-End Plan: Idea to Production

Target: public launch in ~14 weeks, solo founder + AI agents. Long-lead items start in week 1 because they block launch.

## Long-lead items (start Week 1, they take days to weeks)
| Item | Why it blocks | Lead time (VERIFY) |
|---|---|---|
| Domain + brand check | Everything else needs the name | 1 day |
| Business entity (sole prop / LLP / Pvt Ltd) | Bank, GST, payment gateway, WhatsApp verification | 1-3 weeks |
| Meta Business verification + WhatsApp Business API number | Needed for WhatsApp templates | 1-4 weeks |
| SMS DLT registration (TRAI): entity, header, templates | Needed for OTP SMS in India | 1-2 weeks |
| Payment gateway KYC (Phase 2) | Token deposits | 1-3 weeks |
| Dealer conversations and LOIs | No supply, no product | ongoing |
| Lawyer review of Terms/Privacy/Dealer agreement | Launch gate | 1-2 weeks |
| Trademark search (IP India public search) | Avoid renaming later | 1 day search, filing later |

## Week-by-week
**Wk 0-1 Validate and set up**
- Teardowns of all references (docs/08) and synthesis.
- Decide name; check domain, Instagram/X handle, Play Store name, trademark search. Buy domain(s) (docs/13).
- Landing page + waitlist (buyer, dealer). Start dealer outreach (10 calls).
- Open accounts: GitHub org, Vercel, Supabase, Cloudflare, Sentry, PostHog, Resend, MSG91 (or alt), Meta Business.
- Start entity, DLT, Meta verification.

**Wk 2 Foundation (E1)** repo, CI, tokens, components, schema, seed, styleguide.
**Wk 3 Domain logic (E4/E6/E7 core)** pool state machine, bid validation, ranking, pricing, with tests.
**Wk 4 Auth + catalog (E2, E3)** OTP, roles, RLS, catalog admin and public pages.
**Wk 5 Pools (E4)** create/join, pool page, jobs, share, referral links.
**Wk 6 Dealers + bids (E5, E6)** application, verification, portal, sealed bids.
**Wk 7 Award + privacy layer (E7 + docs/14)** ranking, compare, accept, contact reveal with masking, consent log, honeytokens.
**Wk 8 Notifications + admin (E8, E9)** WhatsApp/SMS/email, admin console.
**Wk 9 Content + trust (E10)** all pages, legal drafts, SEO basics, programmatic on-road calculators.
**Wk 10 Hardening (E11)** security review (prompt 91), load test, a11y, perf, E2E, backups restore drill.
**Wk 11 Staging pilot** invite 20-30 friendly buyers and 3 dealers; fix.
**Wk 12 Soft launch** one live pool, one city, manual concierge support.
**Wk 13-14 Iterate and open second model**; publish first verified-savings result.
**Phase 2 (wk 15+)** token via payment provider, delivery proof, reviews, finance/insurance.

## Go-live checklist (all must be true)
- [ ] Domain live with HTTPS, HSTS, www redirect, SPF/DKIM/DMARC
- [ ] Production DB in Mumbai region, PITR or daily backups, restore tested
- [ ] RLS tests pass; no table without policies
- [ ] Secrets only in Vercel/Supabase env; secret scan clean
- [ ] OTP SMS and WhatsApp templates approved and working
- [ ] Rate limits and bot protection on OTP, signup, join, contact reveal
- [ ] Contact masking or consented reveal path working; reveal audit log on
- [ ] Terms, Privacy, Grievance officer, Dealer agreement lawyer-reviewed
- [ ] Error tracking and uptime alerts to phone
- [ ] Admin audit log on; at least 2 admin accounts with 2FA
- [ ] Lighthouse mobile perf >= 90, a11y >= 95
- [ ] Incident runbook and data-breach response steps written (docs/14)
- [ ] 3+ verified dealers onboarded for launch model

## Post-launch cadence
Weekly funnel review, dealer feedback call, 5 buyer interviews, dependency updates, backup restore test monthly, security review quarterly.
