# 02 — Product Requirements

**Project:** ZAWY — Inclusive Education Ecosystem (ذوي للتقنيات المساعدة)  
**Document status:** Planning baseline — implementation not started  
**Scope:** Software-only. Hardware devices, ESP32/Arduino/PCB/RFID integrations are explicitly out of scope.

---

## 1. Purpose

This document converts the ZAWY master directive into verifiable product requirements. It is the reference for MVP scope, architecture, database design, API contracts, accessibility work, testing, and acceptance criteria.

Existing repository evidence is recorded in `01_REPOSITORY_AUDIT.md`. Proposed capabilities are marked as **proposed**; they are not claims that the capability already exists.

---

## 2. Product vision

ZAWY is an integrated digital educational ecosystem — not a conventional LMS. It connects learners, families, educators, specialists, institutions, administrators, and content creators in one accessible, multilingual, role-aware platform.

### 2.1 Product principles

| ID | Principle | Requirement |
|---|---|---|
| PR-01 | Accessibility-first | WCAG 2.2 AA is an engineering acceptance gate, not a later polish task. |
| PR-02 | Inclusion by default | Accessibility preferences are part of the user profile and apply across every module. |
| PR-03 | Privacy by design | Child and disability-related data is minimized, consented, scoped, audited, and deletable. |
| PR-04 | Multilingual | Arabic and English are first-class from MVP; no hardcoded UI strings. |
| PR-05 | Human-supervised AI | AI assists; it never autonomously diagnoses or makes high-impact educational decisions. |
| PR-06 | Modular monolith | Start with clear module boundaries in one deployable application; split only on evidence. |
| PR-07 | Reuse before replacement | Existing Next.js, Supabase, Tailwind, shadcn/ui, CMS tables, and forms are reused where sound. |
| PR-08 | Software-only scope | No hardware, firmware, RFID, or embedded development in this roadmap. |

---

## 3. Target users and personas

| Persona | Needs | Primary modules | Key constraints |
|---|---|---|---|
| Student / learner | Accessible lessons, clear progress, assistive settings | CORE, LEARN, ACCESS, ASSESS | May use screen reader, keyboard only, low vision, cognitive support |
| Parent / guardian | See child progress, communicate, manage consent | CORE, CONNECT, ANALYTICS (basic) | May manage multiple children; must only see linked children |
| Teacher | Manage classes, assign work, review submissions | CORE, LEARN, CONNECT, ANALYTICS | Only assigned classes/students |
| Special education specialist | Student profiles, goals, observations, IEP documentation | CORE, SPECIALIST (post-MVP), ACCESS | Educational documentation only; no medical diagnosis |
| Organization owner/admin | Manage branch, staff, students, settings, reports | CORE, ANALYTICS, CONTENT | Strict tenant isolation |
| Branch manager | Operate one branch within an organization | CORE, ANALYTICS | Tenant/branch scoped |
| Content creator/reviewer | Create and localize accessible learning content | CONTENT | Review workflow; accessibility metadata required |
| Super admin | Platform-wide operations, entitlements, audit | CORE | Highest privilege; MFA required |
| Support agent | Read-only troubleshooting with explicit consent | CORE | No silent access to child records |

---

## 4. Ecosystem module requirements

Legend: **M** = Must Have in MVP, **S** = Should Have in MVP, **C** = Could Have later, **W** = Won't Have Yet.

| Module | Role in ecosystem | MVP status |
|---|---|---|
| A. ZAWY CORE | Identity, orgs, tenancy, RBAC, preferences, localization, audit, subscriptions foundation | **M** |
| B. ZAWY LEARN | Courses, modules, lessons, materials, assignments, progress | **M** |
| C. ZAWY ACCESS | Cross-platform accessibility engine and profiles | **M** |
| D. ZAWY ASSESS | Question banks, quizzes, attempts, reports | **M** (basic) |
| E. ZAWY SPECIALIST | Student profiles, goals, IEP, observations, notes | **S** (limited) / **C** full |
| F. ZAWY CONNECT | Secure messaging, notifications, announcements | **M** (basic) |
| G. ZAWY ANALYTICS | Progress, completion, engagement, basic reports | **M** (basic) |
| H. ZAWY CONTENT | Content library, files, categorization, localization, accessibility metadata | **S** |
| I. ZAWY AI | Lesson/question assistance, simplification, summaries, report drafts | **W** beyond guarded pilot |
| J. ZAWY ACADEMY | Teacher/specialist training and certificates | **W** |

---

## 5. Functional requirements

### 5.1 ZAWY CORE

| ID | Requirement | Priority |
|---|---|---|
| FR-CORE-001 | Users can register and sign in with email/password through Supabase Auth; MFA is mandatory for privileged roles. | M |
| FR-CORE-002 | The system supports user profiles with locale, timezone, and accessibility preferences. | M |
| FR-CORE-003 | Organizations can be created and managed with branches and memberships. | M |
| FR-CORE-004 | Authorization is enforced server-side using resource-level policies. | M |
| FR-CORE-005 | Platform settings, subscription state, and feature entitlements are readable by the application. | M |
| FR-CORE-006 | Audit logs record privileged actions, PII access, exports, deletions, and role changes. | M |
| FR-CORE-007 | Notifications are delivered in-app first; email is an adapter. | S |
| FR-CORE-008 | Support-agent access requires explicit, time-limited consent and is audited. | C |

### 5.2 ZAWY LEARN

| ID | Requirement | Priority |
|---|---|---|
| FR-LEARN-001 | Teachers can create courses with modules and ordered lessons. | M |
| FR-LEARN-002 | Lessons support text, documents, video, and embedded accessible activities. | M |
| FR-LEARN-003 | Students can enroll and see an ordered learning path. | M |
| FR-LEARN-004 | Teachers can create assignments; students can submit files or text. | M |
| FR-LEARN-005 | Progress is tracked at lesson/module/course level. | M |
| FR-LEARN-006 | Course completion is computed from defined rules. | S |
| FR-LEARN-007 | Certificates are deferred. | W |

### 5.3 ZAWY ACCESS

| ID | Requirement | Priority |
|---|---|---|
| FR-ACCESS-001 | Users can set font size, contrast, reduced motion, simplified interface, and focus preferences. | M |
| FR-ACCESS-002 | Preferences persist per user and apply to all modules. | M |
| FR-ACCESS-003 | Full keyboard operation and visible focus indicators are required. | M |
| FR-ACCESS-004 | RTL/LTR switches with layout, calendar, date, and number formatting. | M |
| FR-ACCESS-005 | Captions/transcripts are required for video lessons. | M |
| FR-ACCESS-006 | Organization-level accessibility defaults can override new-user defaults but not block user choices. | S |
| FR-ACCESS-007 | Personalized accessibility profiles (named presets) are available. | C |

### 5.4 ZAWY ASSESS

| ID | Requirement | Priority |
|---|---|---|
| FR-ASSESS-001 | Question banks support multiple question types. | M |
| FR-ASSESS-002 | Teachers can create quizzes from templates. | M |
| FR-ASSESS-003 | Students can attempt assessments with time and accessibility accommodations. | M |
| FR-ASSESS-004 | Results are stored with human-review status. | M |
| FR-ASSESS-005 | Rubrics and advanced reporting are deferred. | C |

### 5.5 ZAWY SPECIALIST

| ID | Requirement | Priority |
|---|---|---|
| FR-SPEC-001 | Authorized specialists can view assigned student educational profiles. | S |
| FR-SPEC-002 | Specialists can record learning goals, observations, interventions, and notes. | S |
| FR-SPEC-003 | IEP documents are viewable and versioned. | C |
| FR-SPEC-004 | The module never emits medical diagnoses. | M (constraint) |

### 5.6 ZAWY CONNECT

| ID | Requirement | Priority |
|---|---|---|
| FR-CONNECT-001 | Parent–teacher and specialist threads are scoped to authorized relationships. | M |
| FR-CONNECT-002 | Announcements can be published by teachers/admins to scoped audiences. | S |
| FR-CONNECT-003 | In-app notifications with email fallback. | S |
| FR-CONNECT-004 | Meeting integration is deferred. | W |

### 5.7 ZAWY ANALYTICS

| ID | Requirement | Priority |
|---|---|---|
| FR-ANALYTICS-001 | Student progress and course completion reports. | M |
| FR-ANALYTICS-002 | Teacher class overview. | M |
| FR-ANALYTICS-003 | Organization-level dashboards with branch filters. | S |
| FR-ANALYTICS-004 | CSV export with audit event. | S |
| FR-ANALYTICS-005 | Predictive analytics is deferred. | W |

### 5.8 ZAWY CONTENT

| ID | Requirement | Priority |
|---|---|---|
| FR-CONTENT-001 | Content library with categories, tags, and localized variants. | S |
| FR-CONTENT-002 | Accessibility metadata (captions, transcript, alt text, reading level). | M where media is used |
| FR-CONTENT-003 | Creator/reviewer workflow with publication states. | S |
| FR-CONTENT-004 | Reusable templates. | C |

### 5.9 ZAWY AI

| ID | Requirement | Priority |
|---|---|---|
| FR-AI-001 | AI outputs are suggestions only and require human approval before publication or use in assessment. | M (constraint) |
| FR-AI-002 | No automated medical diagnosis or high-impact educational decision. | M (constraint) |
| FR-AI-003 | Prompt/output logging excludes unnecessary child PII. | S |
| FR-AI-004 | Lesson/question generation pilots are deferred until governance is approved. | W |

### 5.10 ZAWY ACADEMY

| ID | Requirement | Priority |
|---|---|---|
| FR-ACADEMY-001 | Training courses for teachers and specialists. | W |
| FR-ACADEMY-002 | Completion certificates. | W |

---

## 6. Reuse of existing implementation

The following current assets are requirements inputs, not greenfield replacements:

- Next.js App Router, TypeScript, Tailwind CSS, shadcn/ui primitives.
- Supabase Auth, Postgres, RLS policies, and marketing CMS tables.
- Arabic-first RTL layout and IBM Plex Sans Arabic / Inter typography.
- Public forms (`/api/contact`, `/api/pilot`) with Zod validation and basic abuse controls.
- Admin CMS for products, settings, messages, and pilot requests.
- Existing deployment on Vercel with a production domain.

See `01_REPOSITORY_AUDIT.md` for verified status and `18_ARCHITECTURE_DECISIONS.md` for replacement decisions.

---

## 7. Non-functional requirements

| ID | Area | Requirement |
|---|---|---|
| NFR-A11Y-01 | Accessibility | WCAG 2.2 AA target; automated + manual + assistive-technology testing required before claiming conformance. |
| NFR-I18N-01 | Localization | Arabic and English complete; ICU/Intl formatting for dates, times, numbers, currency. |
| NFR-SEC-01 | Security | Backend authorization on every operation; no frontend-only permissions. |
| NFR-PRIV-01 | Privacy | Data minimization, consent records, retention, export, and deletion workflows for child data. |
| NFR-PERF-01 | Performance | LCP ≤ 2.5s and INP ≤ 200ms on representative mobile hardware for public pages; defined dashboards budgets to follow in `14_TESTING_STRATEGY.md`. |
| NFR-REL-01 | Reliability | Automated migrations, rollback plan, monitored errors and backups. |
| NFR-SCAL-01 | Scalability | Modular monolith with tenant-scoped data from the start; no premature microservices. |
| NFR-OBS-01 | Observability | Structured logs, error tracking, audit trail, and health checks. |
| NFR-MAINT-01 | Maintainability | Generated DB types, API contracts, tests for authorization-critical paths. |

---

## 8. Assumptions requiring confirmation

1. **Brand tokens:** The master directive specifies `#2B6B74`, `#255A61`, `#F8F9FA`, `#FF6B6B`, `#37B24D`. The current site uses HSL teal/mint tokens and an older blueprint uses `#448D92`/`#8BC3B2`. Planning assumes the master directive is canonical and the transition must preserve the teal identity, typography, rounded cards, and Arabic-first feel.
2. **Product naming:** Current seed data uses “ذوي Read/Write/Assess”; the master directive uses “ZAWY LEARN/ACCESS/ASSESS” as modules. Planning treats these as ecosystem modules versus public product names until marketing confirms.
3. **Hardware references:** Existing seed/product copy may mention Braille/RFID-style products. Master directive excludes hardware; planning keeps such references as historical marketing text only and excludes implementation.
4. **Legal scope:** Egypt is the initial market; GDPR/COPPA applicability depends on user geography and age. Legal review is required before child data collection.
5. **Team capacity:** Effort estimates assume a small senior team; see `13_DEVELOPMENT_ROADMAP.md`.

---

## 9. Contradictions and unresolved decisions

| ID | Conflict | Planning resolution | Needs confirmation |
|---|---|---|---|
| C-01 | “All disability categories” versus finite MVP resources | Accessibility baseline applies to all modules; specialized workflows are prioritized by impact and deferred explicitly. | Product owner priority order |
| C-02 | Integrated ecosystem versus achievable MVP | All modules share CORE but only LEARN/ACCESS/CONNECT/ANALYTICS basics ship in MVP. | Stakeholder sign-off |
| C-03 | AI-supported assessment versus no automated diagnosis | AI outputs require human approval; no diagnostic claims. | Legal/clinical advisor |
| C-04 | Existing marketing CMS versus future institutional CMS | Reuse current CMS for public site; introduce separate content module for learning resources rather than overloading marketing tables. | Architecture review |
| C-05 | Supabase RLS versus application RBAC | Use both: RLS for data isolation and service-layer authorization for business rules/auditing. | Security review |

---

## 10. Traceability

Every requirement in this document is traced in:

- `03_MVP_SCOPE.md` — inclusion and priority.
- `04_USER_ROLES_AND_PERMISSIONS.md` — who may perform it.
- `05_USER_STORIES.md` — user-facing narrative and acceptance.
- `06_SYSTEM_ARCHITECTURE.md` / `07_DATABASE_DESIGN.md` / `08_API_SPECIFICATION.md` — technical realization.
- `17_ACCEPTANCE_CRITERIA.md` — release gates.
