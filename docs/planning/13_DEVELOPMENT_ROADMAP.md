# 13 — Development Roadmap

## 0. Assumptions and effort model

Effort ranges assume:

- Team: 1 tech lead/architect, 2 full-stack engineers, 1 frontend/accessibility engineer, fractional design, QA, security, legal, PM.
- Sprints: 2 weeks.
- Existing code is reused; greenfield rebuild is not assumed.
- Timeline is expressed in **engineer-weeks**, not calendar deadlines. Calendar duration depends on team size and review latency.
- Legal review and pilot recruitment can run in parallel but are hard gates before child data.
- No hardware work is included.

Effort labels: **S** ≈ 1–2 engineer-weeks, **M** ≈ 3–6, **L** ≈ 7–12, **XL** >12.

---

## Phase 0 — Repository audit and discovery

**Status:** This planning package plus verification items.

- **Objectives:** Verify repository facts, resolve contradictions, get scope approval.
- **Features:** none.
- **Dependencies:** stakeholder review of docs.
- **Engineering tasks:** confirm live RLS, rotate secrets, verify deployment env, confirm brand tokens, decide legal scope.
- **Acceptance:** all 18 docs approved; unresolved decisions D-01–D-10 assigned owners.
- **Risks:** stale assumptions; credential exposure.
- **Effort:** S.
- **Roles:** CTO/Architect, PM, Security, Legal.
- **Deliverables:** planning docs, risk register, decision log.

---

## Phase 1 — Product architecture and UI/UX

- **Objectives:** Lock target architecture, design system, IA, and MVP slicing.
- **Features:** token map, dashboard wireframes for six roles, component inventory.
- **Dependencies:** Phase 0 approval.
- **Engineering tasks:** ADRs, token AA validation, i18n approach decision, migration skeleton, CI skeleton.
- **Acceptance:** AA contrast evidence; six dashboard wireframes; ADR-001..018 reviewed; import-boundary rules documented.
- **Risks:** brand conflict, over-design before core.
- **Effort:** M.
- **Roles:** Architect, Design, Frontend/A11y, PM.
- **Deliverables:** `06`, `07`, `11`, `18`, design artifacts, CI plan.

---

## Phase 2 — Core infrastructure

- **Objectives:** Establish safe foundation before any student data.
- **Features:** Auth context, middleware, organizations, memberships, roles/permissions, audit logs, accessibility preferences, i18n dictionaries, versioned migrations, generated types.
- **Dependencies:** Phase 1.
- **Engineering tasks:**
  - Add middleware + server `getUser()`.
  - Create tenant tables and RLS helpers.
  - Replace `admin_profiles` global RBAC for education paths.
  - Add `support_grants`, `accessibility_profiles`, i18n dictionaries.
  - Harden public form writes (revoke anon INSERT, service-role API).
  - Add tests for authz matrix and migrations.
- **Acceptance:** cross-tenant denial tests pass; anon direct insert fails; generated types typecheck; audit events emitted.
- **Risks:** RLS lockout, migration drift, service-role misuse.
- **Effort:** L.
- **Roles:** Backend lead, Security, Frontend.
- **Deliverables:** CORE module, migration set, authz test suite.

---

## Phase 3 — Learning MVP

- **Objectives:** Deliver the core learning loop for one pilot tenant.
- **Features:** Courses/modules/lessons, materials, enrollment, assignments, submissions, progress, teacher/student dashboards, on-demand revalidation for public CMS.
- **Dependencies:** Phase 2.
- **Engineering tasks:** LEARN module/services, repositories, role dashboards, accessible forms/tables, upload foundation, cache tags.
- **Acceptance:** teacher can create course→lesson→assignment; student can enroll/submit/complete; parent/teacher progress visible; a11y no serious violations.
- **Risks:** scope creep into assessments/AI; poor upload UX.
- **Effort:** L–XL.
- **Roles:** Full-stack ×2, Frontend/A11y, QA.
- **Deliverables:** LEARN MVP, role dashboards, E2E scripts.

---

## Phase 4 — Accessibility and localization hardening

- **Objectives:** Make accessibility and bilingual support release-grade, not decorative.
- **Features:** Preference engine across modules, reduced motion, high contrast, simplified mode, captions/transcripts pipeline, ar/en parity, RTL/LTR tests.
- **Dependencies:** Phase 2 foundation; runs alongside Phase 3.
- **Engineering tasks:** close A11Y-01..12, token migration, i18n lint, axe suite, AT manual scripts.
- **Acceptance:** WCAG gate in `09`/`17` passes on public + core authenticated flows.
- **Risks:** insufficient AT testers; late design changes.
- **Effort:** L.
- **Roles:** Frontend/A11y, Design, QA, disabled users.
- **Deliverables:** A11y evidence pack, i18n parity report.

---

## Phase 5 — Parent and specialist workflows

- **Objectives:** Connect family and specialist participants without overbuilding.
- **Features:** Parent child switcher, basic CONNECT messaging, notifications, limited specialist goals/observations with authorization grants.
- **Dependencies:** Phase 2/3, consent model.
- **Engineering tasks:** conversations, participant scoping, message UI, notification adapter, specialist notes with no-diagnosis guard.
- **Acceptance:** parent only linked children; teacher only assigned classes; specialist only authorized students; messages audited.
- **Risks:** legal exposure from student notes; notification spam.
- **Effort:** L.
- **Roles:** Full-stack, Security, Domain reviewer.
- **Deliverables:** CONNECT + limited SPECIALIST.

---

## Phase 6 — Analytics

- **Objectives:** Provide explainable progress/reporting, not predictive labels.
- **Features:** Student progress, class overview, organization report, CSV export with audit.
- **Dependencies:** Phases 3–5 data.
- **Engineering tasks:** report read models, export jobs, permission-scoped queries, charts with text alternatives.
- **Acceptance:** all reports pass scope tests; exports audited; charts accessible.
- **Risks:** misleading metrics; performance on large tenants.
- **Effort:** M.
- **Roles:** Full-stack, Data, QA.
- **Deliverables:** ANALYTICS basics.

---

## Phase 7 — AI features (gated)

- **Objectives:** Add AI assistance only after governance is approved.
- **Features:** Lesson/question assistance, text simplification, summaries, report drafts — all suggestions requiring human approval.
- **Dependencies:** Phases 2–6, AI governance, PII rules.
- **Engineering tasks:** AI adapter, prompt/output logging, review UI, no-diagnosis assertions, usage limits.
- **Acceptance:** no AI output reaches final grade/diagnosis/publication without human action.
- **Risks:** ethical/legal breach, prompt injection, cost overrun.
- **Effort:** M–L.
- **Roles:** Backend, Product, Legal, Domain reviewer.
- **Deliverables:** Governed AI pilot.

---

## Phase 8 — Monetization

- **Objectives:** Support B2C/B2B subscriptions.
- **Features:** Plans, entitlements, trials, upgrade/downgrade, billing history, payment adapter.
- **Dependencies:** Phase 2 account model.
- **Engineering tasks:** subscription tables, webhook verification, entitlement service, paywall UX that never removes core accessibility.
- **Acceptance:** entitlements enforced server-side; downgrade preserves data; invoices scoped to payer.
- **Risks:** provider availability, tax/legal complexity.
- **Effort:** M.
- **Roles:** Backend, Product, Legal.
- **Deliverables:** Billing foundation.

---

## Phase 9 — Pilot testing

- **Objectives:** Validate with real Egypt pilot tenants and disabled users.
- **Features:** Onboarding, support process, feedback capture, load/performance tuning.
- **Dependencies:** Phases 3–6 complete; Phase 7 only if explicitly piloted.
- **Engineering tasks:** synthetic → pilot data migration, monitoring, runbooks, UAT scripts, bug triage.
- **Acceptance:** UAT scenarios pass; no critical security/a11y defects; restore drill passes.
- **Risks:** real-world accessibility gaps, institutional procurement requirements.
- **Effort:** M.
- **Roles:** PM, QA, A11y, Support, Engineers.
- **Deliverables:** Pilot report, go/no-go decision.

---

## Phase 10 — Production launch

- **Objectives:** Launch publicly with monitored, reversible releases.
- **Features:** Production environment, custom domain/legal pages, alerting, backup/restore evidence.
- **Dependencies:** Phase 9 go/no-go, credential rotation, legal approval.
- **Engineering tasks:** final CI gate, security headers, rollback drill, launch checklist.
- **Acceptance:** `15`/`17` checklists complete.
- **Risks:** secrets not rotated, legal sign-off delay.
- **Effort:** S–M.
- **Roles:** DevOps, Security, PM.
- **Deliverables:** Production release + post-launch monitoring.

---

## 2. Milestone map

| Milestone | Phases | Outcome |
|---|---|---|
| M0 — Plan approved | 0–1 | Docs, ADRs, decisions assigned |
| M1 — Safe foundation | 2 | Auth/tenant/RBAC/migrations/tests |
| M2 — Accessible learning loop | 3–4 | Course/lesson/assignment/progress + a11y/i18n |
| M3 — Ecosystem basics | 5–6 | Parent/teacher/specialist connect + analytics |
| M4 — Governed optional AI | 7 | Human-supervised suggestions |
| M5 — Commercial ready | 8 | Subscriptions/entitlements |
| M6 — Pilot proven | 9 | UAT evidence and go/no-go |
| M7 — Production | 10 | Public launch |

---

## 3. Sprint template

Each 2-week sprint:

1. Sprint goal tied to a milestone.
2. Select backlog items by priority + dependency.
3. Define acceptance criteria before implementation.
4. Daily review of blockers/decisions.
5. Demo + evidence (tests, a11y, authz matrix).
6. Retrospective updating risks/docs.

Definition of ready: story has role, acceptance criteria, dependencies, design/i18n/a11y notes, test plan.

---

## 4. Critical path

```mermaid
gantt
  title Indicative dependency sequence (not calendar dates)
  dateFormat X
  axisFormat %s
  section Foundation
  Audit + ADRs        :done, a0, 0, 1
  CORE + migrations   :a1, 1, 4
  section Learning
  LEARN MVP           :a2, after a1, 7
  A11y + i18n         :a3, 2, 7
  section Ecosystem
  Connect + Parent    :a4, after a2, 4
  Analytics           :a5, after a4, 3
  section Optional
  AI governance       :a6, after a5, 3
  Monetization        :a7, 4, 7
  Pilot + Launch      :a8, after a5, 4
```

Gantt units are relative effort blocks, not promised dates.

---

## 5. What is deliberately not scheduled

- Hardware/firmware.
- Microservices migration.
- Certificates/Academy.
- Full IEP workflows.
- Predictive/adaptive learning.
- Languages beyond ar/en.
- Full meeting/video integration.
- Multi-region active-active writes.
