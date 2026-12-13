# Security & Privacy Incident Response Runbook

Aligned with `docs/14-security-privacy-playbook.md` and India DPDP Act 2023 breach notification workflow.

## 1. Severity Triggers
- **Sev-1:** Honeytoken canary alert (`honeytokens.triggered_at` / `audit_log.action = 'honeytoken_triggered'`), suspected contact leak, unauthorized DB access, or OTP SMS pumping spike.
- **Sev-2:** Repeated `RevealAuthorizationError` bursts, failed webhook signature attempts, or elevated Turnstile rejections.

## 2. Immediate Containment (< 15 minutes)
1. **Freeze dealer access:** Update offending dealer status to `'suspended'` inside `/admin` -> Dealers tab (blocks RLS `bids`, `pool_members`, and `/api/dealer/reveal` immediately).
2. **Audit trail check:** Export `audit_log` and inspect `contact_reveals` for the affected `dealer_id` and timestamp range.
3. **Secret / session rotation:** Rotate `SESSION_SECRET` / `PHONE_ENCRYPTION_KEY` / provider API keys if credential compromise is suspected, and revoke `user_sessions`.

## 3. Assess, Notify & Postmortem
- Document root cause, exposed data fields (note buyer phones stay encrypted at rest; check `contact_reveals` only), notify Data Protection Board & affected users as legally mandated, and publish postmortem within 5 days.
