# 15 — Deployment Strategy

## 1. Current state

Verified current setup:

- Vercel project `zawy` linked locally (`.vercel/project.json`, gitignored).
- Production domain: `https://zawy-six.vercel.app`.
- `vercel.json`: `npm run build`, output `.next`, `npm install`, framework `nextjs` (`vercel.json:1-6`).
- Successful production deployment from commit `865ca72` after force-pushed history cleanup.
- Firebase App Hosting config exists but is minimal (`apphosting.yaml:1-7`).
- Stale gitignored static export at `site/` is not used by Vercel.
- No CI workflow, no security headers, no env declarations in `vercel.json`.
- `.env.local` contains a leaked/expired `VERCEL_OIDC_TOKEN`; rotation remains required.

---

## 2. Target environments

| Environment | Branch | URL pattern | Data | Purpose |
|---|---|---|---|---|
| Development | local | localhost | local synthetic | Feature work |
| CI | PR commits | ephemeral preview | ephemeral test DB | Automated gates |
| Preview | PR / branch | `*.vercel.app` | sanitized seed | Review + manual QA |
| Staging | `staging` | staging domain | synthetic realistic | Migration, load, UAT |
| Production | `main`/`master` | `zawy-six.vercel.app` + custom domain later | real | Live users |

Promotion from preview to production requires passing gates in `17_ACCEPTANCE_CRITERIA.md`.

---

## 3. Build and release pipeline

```mermaid
flowchart LR
  A[Commit] --> B[npm ci]
  B --> C[Typecheck/lint]
  C --> D[Unit/integration/API tests]
  D --> E[Migration test]
  E --> F[Build]
  F --> G[Preview deploy]
  G --> H[E2E + axe + Lighthouse]
  H --> I{Release gate?}
  I -->|No| J[Block]
  I -->|Yes| K[Promote to production]
  K --> L[Smoke checks + monitor]
```

Changes to `vercel.json` deployment config:

- Replace `npm install` with `npm ci`.
- Add explicit security headers (CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, frame options).
- Declare required env vars in Vercel dashboard, never in repo.
- Consider region selection near Supabase DB for latency.
- Set function memory/timeouts only when measured need exists.

---

## 4. Secrets and configuration

Required environment variables (names only):

```text
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY        # server-only, trusted code
SUPABASE_DB_URL                  # migrations only, CI/admin
VERCEL_OIDC_TOKEN                # remove from local env; rotate
GOOGLE_GENAI_API_KEY             # only if Genkit pilot is enabled
PAYMENT_PROVIDER_SECRET          # future
```

Rules:

- Never commit `.env.local`.
- Keep `.env.local.example` tracked with placeholders only.
- Rotate leaked OIDC and Supabase keys before production hardening gate.
- Separate Supabase projects for production/staging/CI where budget allows.
- Service-role key used only in server-side code and workers; never `NEXT_PUBLIC_*`.

---

## 5. Database deployment

- Move from single `schema.sql` to `supabase/migrations/<timestamp>_name.sql`.
- Apply migrations in CI/staging before application deploy.
- Production migration sequence: backup → staging test → migration → app deploy → smoke check.
- Rollback plan per migration; destructive migrations require explicit approval.
- Seeds split into environment-specific fixture files.
- Generated Supabase types committed after each migration.
- Never modify production data manually without ticket + audit note.

---

## 6. Cache and revalidation

Current: `revalidate = 60`, no on-demand revalidation.

Target:

- Tag CMS reads (`products`, `site-settings`, etc.).
- Admin publish action calls `revalidateTag`/`revalidatePath` on success.
- Keep time-based revalidation as safety net.
- Product images use `next/image` optimization with allowed remote hosts.
- Monitor stale-content incidents.

---

## 7. Monitoring and operations

Required before production launch:

- Error tracking (Sentry or equivalent) with source maps and PII scrubbing.
- Structured logs with request ID, tenant ID (not PII), route, status, duration.
- Uptime checks for `/`, sign-in, API health, and form endpoints.
- Alerts: error-rate spike, auth failures, rate-limit spike, migration failure, backup failure.
- Audit log retention and review cadence.
- Incident runbook with owner, severity, communication, and rollback steps.

---

## 8. Backup and recovery

- Supabase automated backups; verify PITR availability for chosen plan.
- Restore drill each release train or quarterly.
- Store restore evidence in `/docs/operations/` (planned).
- Deletion/retention policy reconciled with backups.
- Disaster recovery target: defined RPO/RTO pending business approval.

---

## 9. Rollback

Application rollback:

1. Promote previous known-good Vercel deployment.
2. Verify health and domain aliases.
3. If database migration was part of release, execute documented down migration or forward-fix.
4. Communicate status and record incident.

Database rollback must be tested in staging. Schema changes that cannot be rolled back require a forward-fix plan.

---

## 10. Deployment acceptance checklist

- [ ] `npm ci` build succeeds.
- [ ] All automated gates pass.
- [ ] Migrations applied to staging without data loss.
- [ ] Env vars configured and secrets rotated.
- [ ] Security headers present.
- [ ] Smoke checks for `/`, `/privacy`, `/terms`, product detail, API forms.
- [ ] Authorization denial tests pass on preview/staging.
- [ ] axe critical/serious violations zero.
- [ ] Monitoring and alerting active.
- [ ] Rollback deployment identified.
