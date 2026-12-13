# Prompt 92 — Production deployment

Read docs/12 go-live checklist and docs/13 runbook.

Do, in order, asking me for any account/credential you cannot create:
1. Create prod and staging env var lists (names only) and `.env.example`.
2. GitHub Actions pipelines: PR checks, preview deploy, prod deploy with manual migration approval.
3. Migration plan (expand/contract) and rollback notes.
4. Security headers + CSP config; Cloudflare WAF/Turnstile integration; rate limiting.
5. Sentry, PostHog (PII scrubbed), uptime check at /api/health.
6. Nightly encrypted pg_dump job to object storage and a documented restore drill.
7. docs/ops/runbook.md and docs/ops/incident.md.
8. Run the go-live checklist and report each item pass/fail with evidence.
Do not deploy to production until every item passes and I approve.
