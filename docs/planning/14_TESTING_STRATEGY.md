# 14 — Testing Strategy

**Current state:** No tests, test scripts, CI workflows, or accessibility/security tooling exist. `typecheck` and `build` are the only reliable automated checks, and `lint` appears broken because no ESLint dependency/config was found.

Testing is a release gate, not a post-launch chore.

---

## 1. Test pyramid

| Layer | Scope | Tooling (to be selected via ADR) | Gate |
|---|---|---|---|
| Static | Types, formatting, lint, dependency scan | TypeScript, ESLint, Prettier, npm audit/osv-scanner | Every commit |
| Unit | Pure logic: permissions, formatters, validators, progress rules | Vitest | Every PR |
| Component | Shared primitives and form states | Vitest + Testing Library | Every PR |
| Integration | Services + test Postgres/Supabase with RLS | Vitest + test DB | Every PR |
| API | HTTP contract, auth, authorization, errors | Supertest-style route tests / Playwright request API | Every PR |
| E2E | Critical user journeys in browser | Playwright | Before merge to main + nightly |
| Accessibility | axe + keyboard + screen reader | axe-core, Playwright, manual AT checklist | Before release |
| Security | Authz bypass, injection, abuse, dependency review | Custom tests + OWASP ZAP baseline (later) | Before release |
| Performance | Lighthouse/Web Vitals budgets | Lighthouse CI / Playwright traces | Before release |
| Localization | ar/en parity, RTL/LTR, locale formatting | i18n lint + E2E assertions | Every PR |
| UAT | Real users in pilot | Scripted scenarios + feedback log | Pilot gate |

---

## 2. CI pipeline target

```mermaid
flowchart LR
  A[Push/PR] --> B[Install with npm ci]
  B --> C[Typecheck + lint]
  C --> D[Unit + component tests]
  D --> E[Integration tests with test DB]
  E --> F[API contract tests]
  F --> G[Build]
  G --> H[E2E smoke + axe]
  H --> I[Deploy preview]
  I --> J[Manual a11y/UAT gate for release]
```

Rules:

- No direct production deployment from an untested commit.
- Migration tests run against an empty DB and a copy of the current schema.
- Preview deployments use seeded test data only.
- Production data is never used in tests.

---

## 3. Test data and environments

| Environment | Data | Purpose |
|---|---|---|
| Local | Seed fixtures, synthetic users | Development |
| CI | Ephemeral Postgres/Supabase test project | Automated tests |
| Preview | Sanitized seed data | Review + manual QA |
| Staging | Synthetic tenant with realistic volume | Migration, load, UAT |
| Production | Real data only | Monitored runtime; no destructive tests |

Fixtures must include: multi-tenant orgs, branches, classes, linked parent/students, teachers, specialists, drafts/published content, quiz attempts, consent states, and accessibility preference variants.

---

## 4. Authorization test matrix

Every protected resource type is tested with:

| Actor | Expected |
|---|---|
| Anonymous | `401`/redirect; no data |
| Other tenant user | `404` (resource hidden) |
| Same tenant, wrong role | `403` |
| Same tenant, wrong branch/class | `403`/`404` |
| Authorized actor | `200` with scoped fields only |
| Support agent without consent | `403` |
| Support agent with expired consent | `403` |
| Service role called from client context | Not possible in browser build; verified by secret scanning |

Critical cases:

- Parent accessing another child.
- Teacher accessing unassigned class.
- Specialist accessing unassigned student.
- Org admin reading another org.
- Student viewing another student's attempt.
- Direct anon insert into contact/pilot tables must fail after hardening.

---

## 5. Accessibility test scenarios

Execute in CI (automated) and manually before release:

1. Screen reader: student completes lesson and quiz; errors and success announced.
2. Keyboard-only: parent switches children, messages teacher, marks notification read.
3. Low vision: 400% zoom, 200% text scale, high contrast, no horizontal scroll.
4. Deaf user: all video content has captions/transcript; notifications visual.
5. Motor disability: dialogs/menus operable with keyboard/switch, Escape/focus-return works.
6. Cognitive support: simplified mode, clear errors, adjustable time.
7. RTL/LTR: Arabic and English parity, mixed-direction fields, locale dates.
8. Admin: product dialog labels and status messages pass axe; no nested interactive markup.

Details in `09_ACCESSIBILITY_SPECIFICATION.md`.

---

## 6. API test scenarios

- Validation: missing fields, invalid email, over-length strings, malformed JSON, unsupported methods.
- Rate limiting: limit reached returns `429` with retry metadata; malformed requests do not bypass.
- Idempotency: duplicate submission with same key does not create duplicate records.
- Error envelope: stable codes, localized messages, no DB internals.
- Authorization: matrix above.
- File upload: mime/size spoofing rejected; unsigned upload denied.
- AI suggestion: cannot set final grade/diagnosis/publication without human action.

---

## 7. Localization tests

- All component text sourced from dictionaries/CMS; no raw literals in components.
- Arabic and English routes render complete flows.
- Direction flips without layout overlap.
- Date/time/number/currency formatting per locale and timezone.
- Missing translation falls back to configured default and logs a warning.
- CMS content variants have explicit locale and fallback.

---

## 8. Performance tests

- Public pages: LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 on representative mobile profile.
- Admin/dashboard: define budgets per role after first instrumented release; initial target ≤3s for primary view.
- Optimize images with `next/image`, lazy loading, and AVIF/WebP.
- Bundle checks for admin routes; load heavy dialogs/charts on demand.
- Load test auth, form submission, lesson listing, and quiz submission with expected pilot concurrency.

---

## 9. Security tests

- Dependency scan blocks new critical/high advisories without documented waiver.
- Secret scanning on history and working tree.
- Authz bypass matrix.
- CSRF/origin checks on state-changing browser routes.
- Rate limiting at edge/app/DB validated.
- Upload malware/size/type checks.
- Audit log emission verified for sensitive actions.
- Rollback and restore drills.

---

## 10. Migration tests

For each migration:

- Apply to empty database → schema matches expected.
- Apply to copy of previous schema → no data loss.
- Re-run → idempotent or explicitly fails with clear version check.
- Rollback script restores prior structure where feasible.
- RLS policies verified with `anon`, `authenticated`, and restricted roles.
- Seed data does not overwrite edits.

---

## 11. UAT scripts

| Participant | Script |
|---|---|
| Student using screen reader | Enroll, read lesson, answer quiz, submit, review result. |
| Parent of multiple children | Switch children, view progress, message teacher, manage consent. |
| Teacher with three classes | Create course, add lesson, assign work, review submissions, export class report. |
| Specialist with multiple records | Open authorized student, add observation/goal, attempt unauthorized record (must fail). |
| Org admin with two branches | Invite staff, set defaults, view branch-filtered report, attempt cross-tenant access (must fail). |
| Content reviewer | Submit draft, fail a11y metadata check, fix, approve, verify learner visibility. |

---

## 12. Definition of done for a feature

A feature is done only when:

1. Requirements and stories have linked acceptance criteria.
2. Unit/integration/API tests pass.
3. E2E happy path + critical denial paths pass.
4. axe has no critical/serious violation introduced.
5. Arabic/English and RTL/LTR pass.
6. Audit events implemented where required.
7. Docs updated (API, DB, ADRs, runbook).
8. Preview reviewed and release gate recorded.
