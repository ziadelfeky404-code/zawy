# 03 — MVP Scope

**Objective:** Deliver a secure, accessible, Arabic/English foundation with a usable learning loop for one initial market (Egypt), without attempting the full ten-module ecosystem at once.

The MVP is intentionally narrower than the full vision. It proves the core value: an inclusive learning platform where identity, accessibility, learning, basic assessment, family/teacher communication, and progress reporting work together under strict privacy and authorization controls.

---

## 1. MVP definition

The MVP includes:

1. A production-quality public marketing site reusing the current Next.js/Supabase CMS.
2. ZAWY CORE: authentication, profiles, organizations, branches, membership, RBAC, localization, accessibility preferences, audit log foundation.
3. ZAWY LEARN: courses, modules, lessons, materials, enrollment, assignments, progress.
4. ZAWY ACCESS: platform-wide preference engine and WCAG 2.2 AA engineering gates.
5. ZAWY ASSESS: question bank, basic quiz/template, attempts, human-review results.
6. ZAWY CONNECT: scoped messaging and in-app notifications.
7. ZAWY ANALYTICS: student progress, teacher class overview, basic organization report.
8. Arabic/English UI with RTL/LTR support from day one.

It excludes hardware, AI generation, certificates, advanced specialist workflows, marketplace, meetings, and microservices.

---

## 2. MoSCoW prioritization

### 2.1 Must Have

| ID | Item | Reasoning |
|---|---|---|
| M-01 | Auth, profiles, organizations, memberships, branches | Every other module depends on identity and tenant scope; retrofitting isolation later is high risk. |
| M-02 | Server-enforced RBAC with role + resource checks | Child data and multi-tenancy make frontend-only permissions unacceptable. |
| M-03 | Accessibility preferences applied globally | Accessibility is the product differentiator; a toolbar added later would be architecturally wrong. |
| M-04 | Arabic/English, RTL/LTR, localized formatting | Business decision; adding i18n later requires rewriting every component and content model. |
| M-05 | Courses → modules → lessons → materials → enrollment | Minimum coherent learning experience. |
| M-06 | Assignments and basic submissions | Needed for teacher/student workflow, not just content viewing. |
| M-07 | Basic question bank, quiz, attempt, result with review flag | Differentiates from plain content site; keeps AI/human-safety boundary explicit. |
| M-08 | Scoped parent/teacher messaging | Basic CONNECT value without building a full collaboration suite. |
| M-09 | Progress and completion reporting | Required for learners, parents, teachers, and institutions. |
| M-10 | Audit logs for privileged/PII actions | Required for trust, investigations, and privacy compliance. |
| M-11 | Consent records and retention metadata foundation | Child data cannot be collected safely without this foundation. |
| M-12 | Migration/rollback pipeline and test gates in CI | Current single `schema.sql` is not sufficient for iterative delivery. |
| M-13 | Reuse and harden existing public forms/CMS | Already live; cheaper and lower risk than replacement. |

### 2.2 Should Have

| ID | Item | Reasoning |
|---|---|---|
| S-01 | Parent dashboard (linked children only) | High user value; depends on M-01/M-09. |
| S-02 | Teacher dashboard (assigned classes only) | High value; depends on M-05/M-09. |
| S-03 | In-app notifications + email adapter | Improves workflows; can ship with limited templates. |
| S-04 | Basic content library with accessibility metadata | Needed before scaling learning content, but full review workflow can wait. |
| S-05 | Limited specialist goal/observation notes | Addresses a core audience, but IEP/full documentation is larger. |
| S-06 | CSV export with audit event | Useful for institutions; not required for first classroom pilots. |
| S-07 | Public `sitemap.xml`, `robots.txt`, structured data | Low-cost SEO/brand improvement on the existing site. |

### 2.3 Could Have

| ID | Item | Reasoning |
|---|---|---|
| C-01 | IEP versioning and specialist reports | Valuable but requires domain/legal validation. |
| C-02 | Organization branch-level analytics | Depends on real multi-branch pilot data. |
| C-03 | Named accessibility profiles | Useful after baseline preference usage is understood. |
| C-04 | Content creator/reviewer workflow | Needed later, but MVP content can be admin-managed. |
| C-05 | On-demand revalidation webhook for CMS | Nice operational improvement over 60s revalidate. |

### 2.4 Won't Have Yet

| ID | Item | Reasoning / revisit trigger |
|---|---|---|
| W-01 | Hardware/firmware/RFID/ESP32/PCB | Explicit master directive exclusion. |
| W-02 | AI lesson/question generation or automated assessment decisions | Requires governance, PII controls, human approval UX, and legal review. |
| W-03 | Automated medical/educational diagnosis | Explicitly prohibited. |
| W-04 | Certificates and ZAWY ACADEMY | Depends on stable learning records and accreditation decisions. |
| W-05 | Meeting/video integration | Expensive, external dependency; messaging first. |
| W-06 | Microservices / event streaming platform | No scaling or team-boundary evidence yet. |
| W-07 | Full rubrics, predictive analytics, adaptive engine | Needs trustworthy data and pedagogy validation. |
| W-08 | Full multilingual beyond Arabic/English | Market-driven expansion after Egypt/MENA validation. |

---

## 3. MVP release slices

| Slice | Outcome | Depends on |
|---|---|---|
| R0 — Foundation | Migrations, generated types, CI, auth/org/RBAC skeleton, design tokens, i18n scaffold | Repository audit approval |
| R1 — Accessible shell | Role-aware app shell, accessibility settings, navigation, error/focus patterns, public site reuse | R0 |
| R2 — Learning loop | Courses, lessons, enrollment, assignments, progress | R0/R1 |
| R3 — Assessment basics | Question bank, quiz, attempt, human-reviewed result | R2 |
| R4 — Family &connect | Scoped messaging, notifications, parent/teacher dashboards | R0/R2 |
| R5 — Reporting & hardening | Analytics basics, audit review, privacy deletion/export, WCAG/AT test pass | R2–R4 |

---

## 4. Scope boundaries

### 4.1 Data boundaries

- MVP stores no medical diagnosis fields.
- Disability/accessibility data is stored only as user preferences or educational support needs with consent.
- Child records are tenant-scoped and relationship-scoped.
- Public marketing forms remain separated from educational records.

### 4.2 Technical boundaries

- One deployable application with modular source boundaries.
- Supabase Postgres remains the system of record.
- No new ORM/service framework before an ADR-approved need.
- Background jobs may use a simple queue table + worker or Supabase Edge Functions initially.

### 4.3 Product boundaries

- One organization can be piloted before multi-branch complexity.
- Arabic is default; English is complete but can be validated with fewer users.
- AI remains dormant except for the existing non-diagnostic product description.

---

## 5. MVP acceptance gates

The MVP is not complete until:

1. All Must Have requirements in `02_PRODUCT_REQUIREMENTS.md` pass acceptance criteria in `17_ACCEPTANCE_CRITERIA.md`.
2. Authorization tests prove cross-tenant and cross-relationship denial on backend paths.
3. WCAG 2.2 AA audit has no critical/serious defects in core flows; manual screen-reader and keyboard scenarios are documented.
4. Arabic/English parity and RTL/LTR layout tests pass.
5. Migrations apply from empty DB and upgrade from the current schema without data loss.
6. Privacy deletion/export and audit logging are demonstrated on test data.
7. CI runs typecheck, unit, integration, API, a11y, and E2E smoke checks before deployment.

---

## 6. Explicit postponement reasons

| Postponed | Why now would be premature |
|---|---|
| Full specialist module | Needs pedagogical/legal validation of IEP and observation data. |
| AI assistance | Needs governance, review UX, prompt/output logging, and child-data strategy. |
| Advanced analytics/adaptive learning | Requires reliable longitudinal data from pilots. |
| Certificates/academy | Depends on accredited content and completion integrity. |
| Microservices | Would add operational cost without a proven bottleneck or team boundary. |
| Additional languages | Translation operations should stabilize on ar/en first. |
