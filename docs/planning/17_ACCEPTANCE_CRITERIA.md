# 17 — Acceptance Criteria

These gates determine whether a phase, slice, or release is complete. Evidence must be stored in the repository or linked from the release checklist. A criterion without evidence is not passed.

---

## 1. Planning and governance

| ID | Criterion | Evidence |
|---|---|---|
| AC-GOV-01 | All 18 planning documents and master plan exist and are linked. | File list + master plan links |
| AC-GOV-02 | Unresolved decisions D-01–D-10 have owners and target phases. | `16_RISKS_AND_DEPENDENCIES.md` |
| AC-GOV-03 | MVP MoSCoW approved by product owner. | Sign-off record |
| AC-GOV-04 | Software-only scope confirmed; no hardware tasks in backlog. | Backlog review |
| AC-GOV-05 | Legal review completed before child data collection. | Legal memo/reference |

---

## 2. Security and credentials

| ID | Criterion | Pass condition |
|---|---|---|
| AC-SEC-01 | Leaked `VERCEL_OIDC_TOKEN` rotated. | Account owner confirmation; old token invalid. |
| AC-SEC-02 | Supabase keys rotated if exposure suspected. | Dashboard rotation confirmation; env updated. |
| AC-SEC-03 | No secrets in tracked files/history. | `git log --all -S` + secret scan clean. |
| AC-SEC-04 | Anonymous direct INSERT into `contact_messages`/`pilot_requests` denied. | Automated anon REST attempt returns error. |
| AC-SEC-05 | Admin paths require server-side session + role check. | Middleware + server tests; no client-only reliance. |
| AC-SEC-06 | `is_admin()`/RLS helpers hardened with pinned `search_path`. | Migration + RLS test evidence. |
| AC-SEC-07 | MFA enforced for privileged roles. | Test with/without MFA. |
| AC-SEC-08 | Rate limiting works at edge, app, and DB layers. | Load/abuse test results. |
| AC-SEC-09 | Audit logs capture role changes, PII access, exports, deletions. | Audit event assertions in tests. |
| AC-SEC-10 | Dependency scan has no unwaived critical advisories. | CI report. |
| AC-SEC-11 | Security headers present in production. | Response header check. |

---

## 3. Database and migrations

| ID | Criterion | Pass condition |
|---|---|---|
| AC-DB-01 | Versioned migrations exist under `supabase/migrations/`. | File inventory. |
| AC-DB-02 | Migration applies to empty DB. | CI job log. |
| AC-DB-03 | Migration upgrades copy of current schema without data loss. | Staging test log. |
| AC-DB-04 | Rollback/forward-fix documented and tested. | Rollback drill evidence. |
| AC-DB-05 | Generated Supabase types committed; no hand-written drift. | `npm run typecheck` passes. |
| AC-DB-06 | Every operational table has `tenant_id` and RLS. | Schema test query. |
| AC-DB-07 | `pilot_program` singleton enforced. | Duplicate insert fails. |
| AC-DB-08 | `media_assets.is_public` honored by RLS; `created_by` FK exists. | Schema/policy test. |
| AC-DB-09 | `updated_at` maintained by trigger. | Update test. |
| AC-DB-10 | PII tables have DELETE/retention path. | Deletion workflow test. |

---

## 4. Authorization and RBAC

| ID | Criterion | Pass condition |
|---|---|---|
| AC-RBAC-01 | Role matrix from `04` implemented server-side. | Matrix test suite. |
| AC-RBAC-02 | Anonymous → `401`; cross-tenant → `404`; wrong role → `403`; authorized → `200`. | API test results. |
| AC-RBAC-03 | Parent sees only linked children. | Fixture test with two children + unrelated child. |
| AC-RBAC-04 | Teacher sees only assigned classes/students. | Fixture test with assigned/unassigned class. |
| AC-RBAC-05 | Specialist sees only authorized students; expired grant denied. | Fixture test. |
| AC-RBAC-06 | Student sees own attempts/submissions only. | Fixture test. |
| AC-RBAC-07 | Client-supplied `tenant_id`, `role`, `status`, `review_state` ignored. | Negative tests. |
| AC-RBAC-08 | Privileged changes require MFA step-up and audit. | E2E + log assertion. |

---

## 5. Accessibility (WCAG 2.2 AA target)

| ID | Criterion | Pass condition |
|---|---|---|
| AC-A11Y-01 | A11Y-01..12 from `09` closed or formally waived. | Issue tracker + evidence. |
| AC-A11Y-02 | axe-core: zero critical/serious violations on public pages, sign-in, admin product dialog, lesson, quiz, parent dashboard. | CI report. |
| AC-A11Y-03 | Keyboard-only scenarios pass without a mouse. | Manual checklist + tester sign-off. |
| AC-A11Y-04 | NVDA/JAWS/VoiceOver scenarios pass on core flows. | AT evidence notes. |
| AC-A11Y-05 | 400% zoom and 200% text scale preserve content/function. | Browser notes/screenshots. |
| AC-A11Y-06 | Token contrast ≥4.5:1 normal text and ≥3:1 large/UI. | Automated token test. |
| AC-A11Y-07 | Every status/error is announced via `role`/live region. | Component tests + AT check. |
| AC-A11Y-08 | Captions/transcripts exist for every video. | Content audit. |
| AC-A11Y-09 | Reduced motion disables non-essential animation. | E2E with media query emulation. |
| AC-A11Y-10 | RTL and LTR layouts pass; English fragments have `lang="en"`. | Localization tests. |
| AC-A11Y-11 | No WCAG compliance claim published without full evidence. | Docs review. |

---

## 6. Internationalization

| ID | Criterion | Pass condition |
|---|---|---|
| AC-I18N-01 | No hardcoded UI strings in components. | i18n lint clean. |
| AC-I18N-02 | Arabic and English complete for all MVP flows. | Parity test. |
| AC-I18N-03 | Locale preference persists per user; org default seeds new users. | E2E. |
| AC-I18N-04 | Dates/times/numbers/currency formatted via Intl with explicit locale/timezone. | Unit tests. |
| AC-I18N-05 | Missing translation falls back safely and logs warning. | Test. |
| AC-I18N-06 | Mixed-direction fields readable (`lang`/`dir`). | Visual + AT check. |

---

## 7. Functional MVP scope

| Module | Criterion |
|---|---|
| CORE | Register/sign in, profile, org, branch, membership, role, preferences, audit, entitlement read all pass. |
| LEARN | Teacher creates course→module→lesson→assignment; student enrolls, views materials, submits, completes. |
| ACCESS | Preferences apply across core flows and persist. |
| ASSESS | Teacher builds quiz; student attempts; result has human review status. |
| CONNECT | Scoped parent–teacher conversation + in-app notification. |
| ANALYTICS | Student progress, teacher class overview, org basic report render with scoped data. |
| Public site | CMS content, product pages, privacy/terms, contact/pilot forms work. |
| Postponed | No hardware, AI final decisions, certificates, meetings, microservices in release. |

---

## 8. API quality

| ID | Criterion | Pass condition |
|---|---|---|
| AC-API-01 | OpenAPI contract exists for all `/api/v1` endpoints. | File + generated docs. |
| AC-API-02 | Validation rejects malformed JSON with `400`, not `500`. | API test. |
| AC-API-03 | Max lengths align with DB; over-length returns `400`. | API test. |
| AC-API-04 | Error envelope stable and localized; no provider internals. | API test. |
| AC-API-05 | Idempotency keys prevent duplicate submissions/entitlement events. | API test. |
| AC-API-06 | Rate limit returns `429` with retry info. | API test. |
| AC-API-07 | AI suggestions cannot set final grade/diagnosis/publication. | Contract assertion. |

---

## 9. Performance

| ID | Criterion | Target |
|---|---|---|
| AC-PERF-01 | Public pages LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 on representative mobile profile. | Lighthouse CI |
| AC-PERF-02 | Primary role dashboard ≤3s initial meaningful render (baseline to be refined after instrumentation). | Trace |
| AC-PERF-03 | Images optimized/lazy; no `unoptimized` for DB images. | Code + trace review |
| AC-PERF-04 | Admin heavy dialogs/charts code-split. | Bundle analysis |
| AC-PERF-05 | Load test for auth, form submit, lesson list, quiz submit passes agreed pilot concurrency. | Report |

---

## 10. Testing and CI

| ID | Criterion | Pass condition |
|---|---|---|
| AC-CI-01 | `npm ci`, typecheck, lint, unit, integration, API tests run on every PR. | CI log |
| AC-CI-02 | Build + E2E smoke + axe run before preview ready. | CI log |
| AC-CI-03 | Production deploy blocked until gates pass. | Branch protection |
| AC-CI-04 | Test DB isolated; no production data used. | Config review |
| AC-CI-05 | Migration tests run on empty + previous schema. | CI log |
| AC-CI-06 | Coverage thresholds for authorization-critical services agreed and met. | Coverage report |

---

## 11. Deployment and operations

| ID | Criterion | Pass condition |
|---|---|---|
| AC-OPS-01 | `vercel.json` uses `npm ci`; headers configured. | Config review |
| AC-OPS-02 | Env vars configured in Vercel only; service role never client-exposed. | Dashboard checklist |
| AC-OPS-03 | Preview, staging, production separation verified. | Deployment inventory |
| AC-OPS-04 | Monitoring/alerts active for errors, auth spikes, rate limits, migrations. | Alert test |
| AC-OPS-05 | Backup restore drill passed. | Evidence |
| AC-OPS-06 | Rollback deployment identified and tested. | Drill evidence |
| AC-OPS-07 | README/setup/env/migration docs accurate. | Docs review |
| AC-OPS-08 | Stale `site/` export not deployed. | Deployment config check |

---

## 12. Privacy and legal

| ID | Criterion | Pass condition |
|---|---|---|
| AC-PRIV-01 | Consent purpose/version/time/withdrawal recorded. | Test fixture |
| AC-PRIV-02 | Data export and deletion workflows tested on synthetic data. | Test evidence |
| AC-PRIV-03 | No medical diagnosis fields or claims. | Schema/content review |
| AC-PRIV-04 | Retention policy documented per record class. | Policy doc |
| AC-PRIV-05 | Legal review for Egypt/GDPR/COPPA applicability complete. | Legal sign-off |
| AC-PRIV-06 | AI prompts exclude unnecessary child PII. | Log review |

---

## 13. Pilot and launch

| ID | Criterion | Pass condition |
|---|---|---|
| AC-UAT-01 | Student screen-reader scenario passed. | UAT log |
| AC-UAT-02 | Parent with multiple children scenario passed. | UAT log |
| AC-UAT-03 | Teacher with multiple classes scenario passed. | UAT log |
| AC-UAT-04 | Specialist with multiple records + denial scenario passed. | UAT log |
| AC-UAT-05 | Organization with two branches scenario passed. | UAT log |
| AC-UAT-06 | No open critical/serious security or accessibility defects. | Bug triage |
| AC-UAT-07 | Go/no-go signed by PM, tech lead, security, a11y lead. | Sign-off |

---

## 14. Release verdict

A release is accepted only if **all** applicable gates above pass. Waivers require owner, rationale, expiry date, and compensating control. No waiver is allowed for AC-SEC-01–04, AC-RBAC-01–08, or AC-A11Y-02–05.
