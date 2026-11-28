# ZAWY Master Implementation Plan

**Project:** ZAWY — Inclusive Education Ecosystem (ذوي للتقنيات المساعدة)  
**Document type:** Engineering-grade blueprint for a future coding agent or development team  
**Status:** Planning complete — **awaiting explicit approval before development starts**  
**Scope:** Software-only. No hardware, firmware, ESP32, Arduino, PCB, or RFID integrations.

---

## 1. How to use this plan

1. Read `01_REPOSITORY_AUDIT.md` to understand what exists.
2. Resolve decisions in `16_RISKS_AND_DEPENDENCIES.md`.
3. Approve scope in `02_PRODUCT_REQUIREMENTS.md` and `03_MVP_SCOPE.md`.
4. Follow the sequence in this document; do not start later phases early.
5. Pick tasks from `00_IMPLEMENTATION_BACKLOG.md` by dependency order.
6. Apply gates in `17_ACCEPTANCE_CRITERIA.md` before each promotion.

No application code, packages, database changes, or production data changes are authorized by this document.

---

## 2. Document map

| # | Document | Purpose |
|---|---|---|
| 00 | `00_IMPLEMENTATION_BACKLOG.md` | Independently actionable task backlog with IDs, priority, dependencies, acceptance, effort. |
| 01 | `01_REPOSITORY_AUDIT.md` | Verified current implementation, debt, gaps, reuse/refactor decisions. |
| 02 | `02_PRODUCT_REQUIREMENTS.md` | Vision, personas, module requirements, NFRs, assumptions, contradictions. |
| 03 | `03_MVP_SCOPE.md` | MoSCoW, release slices, exclusions and rationale. |
| 04 | `04_USER_ROLES_AND_PERMISSIONS.md` | RBAC/ABAC model, scope rules, enforcement, role lifecycle. |
| 05 | `05_USER_STORIES.md` | User-facing stories and testable acceptance criteria. |
| 06 | `06_SYSTEM_ARCHITECTURE.md` | Target layers, modules, auth/authz flows, caching, jobs, storage. |
| 07 | `07_DATABASE_DESIGN.md` | ERD, table definitions, indexes, tenancy, isolation, migrations, retention. |
| 08 | `08_API_SPECIFICATION.md` | Current endpoints, target REST contract, errors, auth, OpenAPI. |
| 09 | `09_ACCESSIBILITY_SPECIFICATION.md` | WCAG 2.2 AA requirements, current defects, AT scenarios, release gate. |
| 10 | `10_SECURITY_AND_PRIVACY.md` | Threat model, controls, child privacy, legal review, remediation priority. |
| 11 | `11_UI_UX_SPECIFICATION.md` | Brand/token direction, design system, role dashboards, public site evolution. |
| 12 | `12_BUSINESS_MODEL.md` | B2C/B2B subscriptions, entitlements, payment abstraction, billing data. |
| 13 | `13_DEVELOPMENT_ROADMAP.md` | Phases 0–10, dependencies, effort, roles, deliverables, critical path. |
| 14 | `14_TESTING_STRATEGY.md` | Test pyramid, CI, authz matrix, a11y/UAT/security/migration tests. |
| 15 | `15_DEPLOYMENT_STRATEGY.md` | Vercel/Supabase topology, environments, secrets, migrations, rollback. |
| 16 | `16_RISKS_AND_DEPENDENCIES.md` | Risk register, assumptions, unresolved decisions, early warnings. |
| 17 | `17_ACCEPTANCE_CRITERIA.md` | Measurable release gates with evidence requirements. |
| 18 | `18_ARCHITECTURE_DECISIONS.md` | ADR-001..020 with context, alternatives, consequences. |

---

## 3. Repository health summary

The repository contains a working Arabic-first Next.js marketing site with a Supabase CMS, public contact/pilot forms, basic admin pages, and Vercel deployment. It is **not** yet an EdTech platform.

**Strong foundations to keep:** Next.js 15 App Router, React 19, TypeScript, Tailwind, shadcn/Radix primitives, Supabase Auth/Postgres/RLS, teal Arabic-first design, live deployment.

**Unsafe to scale as-is:** global `admin_profiles` RBAC, client-only admin guard, direct anonymous PostgREST inserts, in-memory rate limiting, hand-written types, single `schema.sql`, hardcoded strings, contrast failures, no tests/CI.

**Critical immediate action:** rotate leaked credentials. History purge does not invalidate them.

---

## 4. Recommended target architecture

```mermaid
flowchart TB
  subgraph Present
    P1[Next.js public site]
    P2[Client admin pages]
    P3[2 POST route handlers]
  end

  subgraph Target["Target modular monolith"]
    T1[Next.js presentation + role dashboards]
    T2[/api/v1 + server actions/]
    T3[Domain services: CORE LEARN ACCESS ASSESS CONNECT ANALYTICS CONTENT]
    T4[AuthZ policy + audit + i18n + accessibility services]
    T5[Repository layer + generated types]
  end

  subgraph Data
    S1[(Supabase Postgres + RLS)]
    S2[Supabase Auth]
    S3[(Supabase Storage)]
    Q[Job queue]
  end

  P1 --> T1
  P2 --> T1
  P3 --> T2
  T1 --> T2 --> T3 --> T4
  T3 --> T5 --> S1
  S2 --> T2
  T3 --> S3
  T3 --> Q
```

Decisions: keep Next.js and Supabase; add service/module boundaries; no NestJS/Prisma/microservices until evidence justifies them. See `18_ARCHITECTURE_DECISIONS.md`.

---

## 5. MVP feature list

Must ship:

- CORE: auth, profiles, organizations, branches, memberships, RBAC, accessibility preferences, localization, audit foundation.
- LEARN: courses, modules, lessons, materials, enrollment, assignments, submissions, progress.
- ACCESS: preferences applied platform-wide; WCAG 2.2 AA gates.
- ASSESS: question bank, basic quiz, attempts, human-reviewed results.
- CONNECT: scoped parent–teacher messaging and in-app notifications.
- ANALYTICS: student progress, teacher class overview, basic org report.
- Public site: existing CMS/product/legal/forms hardened and completed.

Full details: `03_MVP_SCOPE.md`.

---

## 6. Out-of-scope features

- Hardware/firmware/RFID/ESP32/PCB.
- AI generation or autonomous assessment decisions in MVP.
- Medical diagnosis of any kind.
- Certificates and ZAWY ACADEMY.
- IEP full workflows and advanced specialist reporting.
- Meeting/video integration.
- Predictive/adaptive learning.
- Languages beyond Arabic/English.
- Microservices, Kafka, Redis, multi-region active-active writes.

---

## 7. Database architecture summary

- Keep public CMS tables; fix singleton, media, settings, direct-insert, DELETE/retention issues.
- Introduce tenant-rooted normalized model: organizations → branches/memberships → students/classes → learning/assessment/communication records.
- Every operational table gets `tenant_id`, UUID PK, FK discipline, RLS, indexes, generated types.
- Child data minimized; consent/audit/retention before first student record.
- Versioned migrations with up/rollback and staging proof.

See `07_DATABASE_DESIGN.md`.

---

## 8. API architecture summary

- Keep `/api/contact` and `/api/pilot` as compatibility routes during migration.
- Add `/api/v1/*` with strict schemas, consistent errors, pagination, OpenAPI, auth, and server-derived tenant context.
- Public form writes move server-only; anon direct inserts denied.
- All protected operations follow `authenticate → policy → operation → audit`.

See `08_API_SPECIFICATION.md`.

---

## 9. UI/UX implementation plan

- Preserve teal identity, IBM Plex Sans Arabic/Inter, rounded cards, whitespace, Arabic-first RTL.
- Adopt master brand tokens through AA-validated design variables.
- Reuse used shadcn primitives; repair/remove unused/broken ones.
- Build separate dashboards for student, teacher, parent, specialist, org admin, super admin.
- Add public `/products`, FAQ, real imagery, sitemap/robots, structured data.
- Fix current a11y defects before adding new screens.

See `11_UI_UX_SPECIFICATION.md` and `09_ACCESSIBILITY_SPECIFICATION.md`.

---

## 10. Implementation sequence

```mermaid
flowchart LR
  P0[Phase 0 Plan + decisions] --> P1[Phase 1 Architecture + UI/UX]
  P1 --> P2[Phase 2 CORE foundation]
  P2 --> P3[Phase 3 LEARN MVP]
  P2 --> P4[Phase 4 A11y + i18n]
  P3 --> P5[Phase 5 Parent/Connect + limited Specialist]
  P3 --> P6[Phase 6 Analytics]
  P4 --> P5
  P5 --> P7[Phase 7 Governed AI - optional]
  P2 --> P8[Phase 8 Monetization]
  P5 --> P9[Phase 9 Pilot]
  P6 --> P9
  P7 -.optional.-> P9
  P8 -.can run parallel.-> P9
  P9 --> P10[Phase 10 Production launch]
```

**Hard rule:** Phase 2 (tenant/RBAC/migrations) must precede any student data. Phase 4 must precede any public claim of accessibility. Phase 9 cannot start before legal review.

---

## 11. Phase-to-document map

| Phase | Primary documents | Exit gate |
|---|---|---|
| 0 | 01, 16, 18 | Docs approved; decisions assigned |
| 1 | 06, 07, 11, 18 | ADRs + AA token evidence + wireframes |
| 2 | 04, 07, 08, 10, 14 | AC-SEC, AC-DB, AC-RBAC |
| 3 | 02, 05, 08, 11 | LEARN functional + a11y smoke |
| 4 | 09, 11, 14 | AC-A11Y, AC-I18N |
| 5 | 04, 05, 10 | CONNECT/SPECIALIST scope tests |
| 6 | 02, 05, 08 | Analytics scope/export tests |
| 7 | 02, 10, 18 | AI governance assertions |
| 8 | 12, 08 | Entitlement tests |
| 9 | 14, 17 | UAT sign-off |
| 10 | 15, 17 | Launch checklist |

---

## 12. Gate policy

- A phase cannot be called complete without its acceptance evidence.
- Security gates AC-SEC-01–04, authorization gates AC-RBAC-01–08, and accessibility gates AC-A11Y-02–05 have **no waiver**.
- Waivers require owner, rationale, expiry, and compensating control.
- Production deploys are blocked until CI gates pass.

---

## 13. Critical risks

1. Leaked credentials still valid — rotate now.
2. Anonymous direct inserts bypass form controls — revoke now.
3. Client-only admin authorization — move server-side now.
4. Tenant model added after student data exists — add before Phase 3.
5. Accessibility treated as later polish — foundation phase required.
6. Full ecosystem scope overwhelms team — enforce MoSCoW.
7. Legal exposure from child data — review before pilot.

Full register: `16_RISKS_AND_DEPENDENCIES.md`.

---

## 14. Unresolved decisions

D-01 credential rotation, D-02 brand tokens, D-03 product/module naming, D-04 RBAC edge cases, D-05 child age/COPPA, D-06 pricing/payment provider, D-07 notification provider, D-08 Prisma/NestJS revisit, D-09 retention periods, D-10 custom domain/legal ownership.

---

## 15. Recommended first implementation milestone

**Milestone M1 — Safe Foundation**, not a new feature.

Scope:

1. Rotate credentials (outside repo).
2. Add versioned migration skeleton + generated types.
3. Add server auth middleware and authorization context.
4. Add organizations/branches/memberships/roles/permissions/audit tables with RLS.
5. Revoke public direct inserts; server-only form writes with persisted rate limiting.
6. Add i18n dictionaries and token scaffolding.
7. Add CI running typecheck, lint, unit, authz matrix, migration tests.

Exit: `AC-SEC-01..11`, `AC-DB-01..06`, `AC-RBAC-01..08`, `AC-CI-01..05` pass on CI/staging.

Why first: every later module touches identity, tenant isolation, and audit. Building them first prevents a dangerous rewrite after real student data exists.

---

## 16. Final decision summary

| Question | Answer |
|---|---|
| What should we build first? | M1 Safe Foundation: secret rotation, migrations/types, server auth, tenant/RBAC, hardened forms, CI. |
| What should we postpone? | AI generation, certificates, IEP full workflows, meetings, microservices, extra languages, hardware. |
| What existing code should we reuse? | Next.js app, Tailwind/shadcn primitives, Supabase Auth/Postgres/RLS, CMS tables/forms, Arabic-first layout, Vercel deployment. |
| What needs refactoring? | Admin guard, API validation/rate limiting, schema→migrations, generated types, i18n/tokens, duplicated forms/maps, dead dependencies, caching. |
| Biggest technical risk? | Cross-tenant/child-data leakage from incomplete backend authorization and RLS. |
| Biggest product risk? | Building the full ecosystem before validating a focused accessible learning MVP. |
| Minimum team? | Tech lead/architect, 2 full-stack engineers, 1 frontend/a11y engineer, fractional design/QA/security/legal/PM. |
| Most realistic path to launch? | Reuse current stack, ship CORE+LEARN+ACCESS basics to one Egyptian pilot tenant, prove a11y/authz/privacy gates, then expand. |

---

## 17. Approval required

Development starts only after explicit approval of:

1. This master plan and document set.
2. MVP MoSCoW.
3. ADR-015 brand token migration or explicit decision to keep current tokens.
4. D-01 credential rotation completion.
5. D-05 legal/child-data scope.
