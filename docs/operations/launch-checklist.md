# Production launch checklist (ZAWY-054 / AC-OPS-06..08, AC-GOV-05, AC-UAT-07)

**Status:** Checklist ready — **go/no-go not signed**. This document records readiness; it does
not authorise deployment.

Launch depends on ZAWY-053 (pilot UAT) and ZAWY-002 (decision closure). Do not promote a build
while any **blocker** is open.

## Blockers (all must be closed)

| # | Item | Acceptance | Evidence | Current state |
|---|---|---|---|---|
| 1 | Rotate leaked `VERCEL_OIDC_TOKEN` and suspect Supabase keys | AC-SEC-01..03 | Rotation record | **Blocked** — dashboard access needed (ZAWY-001) |
| 2 | Verify live RLS, grants, env, `metadataBase`, no stale `site/` export | AC-OPS-02, AC-OPS-08 | Deployment inventory | **Blocked** — dashboard access needed (ZAWY-003) |
| 3 | Security headers verified in production | AC-SEC-11 | Header check | **Pending** — configured in `vercel.json`, not verified live |
| 4 | Apply all 15 migrations to staging and production | AC-DB-01..04 | Migration log | **Blocked** — DB access needed |
| 5 | Backup/restore drill passed | AC-OPS-05 | `docs/operations/evidence/` | **Blocked** — see `backup-restore-drill.md` |
| 6 | Rollback deployment identified and drill recorded | AC-OPS-06 | Drill evidence | **Pending** |
| 7 | Pilot UAT scripts executed | AC-UAT-01..06 | UAT log | **Blocked** — real users and AT testers needed (ZAWY-053) |
| 8 | Legal review before child/disability/payment data collection | AC-GOV-05, AC-PRIV-05 | Legal memo | **Blocked** — legal sign-off needed |
| 9 | D-01..D-10 owners/dates and ADR-015 sign-off | AC-GOV-01..04 | Signed decision log | **Blocked** — ZAWY-002 |
| 10 | Zero open critical/serious security or a11y defects | AC-UAT-06 | Triage report | **Pending** |
| 11 | No critical dependency advisories; waiver log current | AC-SEC-10 | `docs/DEPENDENCY_ADVISORIES.md` | **Ready** — 0 critical, 2 accepted with 2026-12-15 review |
| 12 | All automated gates pass on release commit | AC-CI-01, AC-CI-06 | CI run link | **Ready** — `npm run validate` passed locally |

## Automated gates (release commit)

- `npm ci` from committed lockfile.
- `npm run validate` — migrations, i18n, RTL, secret scan, typecheck, lint, 17 test files / 69
  tests, production build.
- `npm audit --json` — zero critical; remaining waivers reviewed and in date.
- Preview deployment smoke: `/`, `/privacy`, `/terms`, `/products`, both sign-in pages,
  `/api/health`, public form submission path.

## Monitoring readiness (AC-OPS-04)

Code is in place: structured PII-scrubbed logs, request IDs on middleware and API error responses,
`/api/health`, optional `OBSERVABILITY_WEBHOOK_URL` sink, and audit events for privileged writes.

Still required in the dashboard:

- [ ] Error-rate spike alert wired to structured error events.
- [ ] Auth-failure spike alert.
- [ ] Rate-limit spike alert (429 responses / `rate_limit` audit events).
- [ ] Migration-failure and backup-failure alerts.
- [ ] Uptime checks for `/`, sign-in, `/api/health`, and form endpoints.
- [ ] One alert test fired and acknowledged (AC-OPS-04 pass condition).

## Documentation accuracy (AC-OPS-07)

- [ ] `README.md` setup steps match current scripts and env template.
- [ ] `.env.local.example` matches deployed env (no AI key; observability key optional).
- [ ] Migration order and rollback notes match `supabase/migrations/`.
- [ ] `docs/DEPENDENCY_ADVISORIES.md` reflects the release commit.

## Deployment and rollback

1. Promote the verified preview deployment to production.
2. Verify domain aliases, `?lang=ar|en` canonical redirects, and health endpoint.
3. Re-check security headers on the production origin.
4. If rollback is needed: promote the previous known-good deployment, verify health, then apply
   the documented down/forward-fix for any migration in the release (see
   `docs/planning/15_DEPLOYMENT_STRATEGY.md` §9).
5. Record the incident and communication.

## Go/no-go sign-off (AC-UAT-07)

All four roles must sign. Unsigned means **no launch**.

- [ ] Product / PM
- [ ] Tech lead
- [ ] Security
- [ ] Accessibility lead

**Decision:** ☐ GO ☐ NO-GO  **Date:** ________  **Notes:** ________________________
