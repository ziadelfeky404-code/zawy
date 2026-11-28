# 00 — Implementation Backlog

**Rule:** Every task is independently understandable, has acceptance criteria and dependencies, and must not begin before its dependencies are done. Priorities: **P0 = Must Have**, **P1 = Should Have**, **P2 = Could Have / Deferred**. Effort: **S** ≈1–2 engineer-weeks, **M** ≈3–6, **L** ≈7–12.

This backlog supports `ZAWY_MASTER_IMPLEMENTATION_PLAN.md`. It is **not authorization to implement**.

---

## Epic 0 — Governance, security, and operations

| ID | Feature / Story | Engineering task | Priority | Depends on | Acceptance | Effort |
|---|---|---|---|---|---|---|
| ZAWY-001 | Credential rotation | Rotate leaked `VERCEL_OIDC_TOKEN` and suspect Supabase keys; remove token from local env; update Vercel env values. | P0 | None | AC-SEC-01, AC-SEC-02, AC-SEC-03 | S |
| ZAWY-002 | Decision closure | Assign owners/dates to D-01–D-10; record sign-off on MVP and ADR-015. | P0 | None | AC-GOV-01..04 | S |
| ZAWY-003 | Live environment verification | Verify deployed RLS, grants, env vars, `metadataBase`, Supabase version pairing, and stale `site/` not deployed. | P0 | ZAWY-001 | AC-OPS-02, AC-OPS-08 | S |
| ZAWY-004 | CI skeleton | Add CI running `npm ci`, typecheck, lint (with real ESLint config), unit/integration/API tests, build. | P0 | ZAWY-003 | AC-CI-01, AC-CI-06 | M |
| ZAWY-005 | Secret scanning | Add pre-commit/CI secret scan and history check; document no-secrets policy. | P0 | ZAWY-001, ZAWY-004 | AC-SEC-03 | S |
| ZAWY-006 | Dependency hygiene | Remove unused `patch-package`, date-fns if unused, dead UI deps; add direct `genkit` dep or remove AI stub; review advisories with waiver log. | P1 | ZAWY-004 | AC-SEC-10 | S |
| ZAWY-007 | Security headers | Configure CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, frame options in Vercel. | P0 | ZAWY-004 | AC-SEC-11 | S |
| ZAWY-008 | Deployment hardening | Replace `npm install` with `npm ci`, declare env in Vercel, set region/function config only if measured. | P0 | ZAWY-003 | AC-OPS-01, AC-OPS-03 | S |
| ZAWY-051 | Observability | Add structured logs, request IDs, PII scrubbing, error tracking, health check, and alerts. | P0 | ZAWY-004 | AC-OPS-04 | M |
| ZAWY-052 | Backup/restore drill | Verify Supabase backup/PITR, execute restore drill on staging, document RPO/RTO proposal. | P0 | ZAWY-004 | AC-OPS-05 | S |
| ZAWY-053 | Pilot UAT | Execute student/parent/teacher/specialist/org scripts with real pilot users and AT testers. | P0 | ZAWY-030..ZAWY-042, ZAWY-038 | AC-UAT-01..07 | M |
| ZAWY-054 | Production launch | Complete launch checklist, rollback drill, monitoring, legal sign-off, go/no-go. | P0 | ZAWY-053, ZAWY-002 | AC-OPS-06..08, AC-GOV-05 | S |

---

## Epic 1 — CORE foundation

| ID | Feature / Story | Engineering task | Priority | Depends on | Acceptance | Effort |
|---|---|---|---|---|---|---|
| ZAWY-009 | Migration framework | Create `supabase/migrations/` with baseline snapshot, transactional up migrations, rollback notes, version check. | P0 | ZAWY-002 | AC-DB-01..04 | M |
| ZAWY-010 | Generated DB types | Generate Supabase `Database` types; replace hand-written `src/types/supabase.ts`; remove duplicate local interfaces. | P0 | ZAWY-009, ZAWY-012 | AC-DB-05 | S |
| ZAWY-011 | Timestamp automation | Add `set_updated_at()` trigger and apply to all tables with `updated_at`. | P0 | ZAWY-009 | AC-DB-09 | S |
| ZAWY-012 | CMS schema defect fixes | Add `pilot_program` singleton key, `media_assets.created_by` FK + public policy, scope `site_settings`, DELETE policies for PII, harden `is_admin()` search_path. | P0 | ZAWY-009 | AC-DB-07, AC-DB-08, AC-SEC-06 | M |
| ZAWY-013 | Server auth middleware | Add `middleware.ts`, server `getUser()`, secure cookie options, session refresh, sign-in redirect by role. | P0 | ZAWY-009 | AC-SEC-05 | M |
| ZAWY-014 | Organization model | Create `organizations`, `branches`, `user_profiles` with UUIDs, tenant IDs, RLS. | P0 | ZAWY-013 | AC-DB-06 | M |
| ZAWY-015 | RBAC model | Seed `roles`, `permissions`, `role_permissions`; implement tenant-aware `has_tenant_permission()`. | P0 | ZAWY-014 | AC-RBAC-01, AC-SEC-06 | M |
| ZAWY-016 | Memberships | Create `organization_members` + `support_grants`; build server authorization context resolver. | P0 | ZAWY-015 | AC-RBAC-01..08 | M |
| ZAWY-017 | Audit service | Create append-only `audit_logs` and service methods for privileged/PII actions. | P0 | ZAWY-016 | AC-SEC-09 | M |
| ZAWY-018 | Accessibility preference schema | Create `accessibility_profiles` and profile fields; no UI yet. | P0 | ZAWY-014 | AC-A11Y-10 | S |
| ZAWY-019 | i18n layer | Add dictionaries for ar/en, Intl helpers, locale/timezone user preference, i18n lint. | P0 | ZAWY-013 | AC-I18N-01..06 | M |
| ZAWY-020 | Design token migration | Map master brand tokens to CSS variables with AA contrast evidence; migrate used components; add reduced-motion CSS. | P0 | ZAWY-019, ZAWY-037 | AC-A11Y-06, AC-A11Y-09 | M |
| ZAWY-021 | Public form server write path | Revoke anon INSERT; write via server-only client; keep compatibility routes; add consent/retention columns. | P0 | ZAWY-009, ZAWY-013 | AC-SEC-04 | M |
| ZAWY-022 | Persisted rate limiting | Add distributed limiter keyed by platform-verified IP + action; edge limit; malformed requests handled separately. | P0 | ZAWY-021 | AC-SEC-08 | M |
| ZAWY-023 | Strict API validation | Add `.strict()`, max lengths, JSON parse 400 handling, non-object guard, localized field errors. | P0 | ZAWY-021 | AC-API-02, AC-API-03 | S |
| ZAWY-024 | Shared form primitives | Replace duplicated contact/pilot form logic with an accessible shared form component using labels, autocomplete, live regions. | P0 | ZAWY-019, ZAWY-023 | AC-A11Y-04, AC-A11Y-07 | M |
| ZAWY-049 | Integration test harness | Ephemeral test DB with anon/auth/service roles; fixtures for tenants/branches/classes/users. | P0 | ZAWY-016 | AC-CI-02, AC-CI-05 | M |
| ZAWY-050 | E2E suite | Playwright smoke for public forms, sign-in, role dashboards, course flow; axe integration. | P0 | ZAWY-004, ZAWY-049 | AC-CI-02, AC-A11Y-02 | M |

---

## Epic 2 — ZAWY LEARN

| ID | Feature / Story | Engineering task | Priority | Depends on | Acceptance | Effort |
|---|---|---|---|---|---|---|
| ZAWY-025 | Course structure | Implement `courses`, `course_localizations`, `modules`, `lessons` schema + services + RLS. | P0 | ZAWY-017, ZAWY-019 | FR-LEARN-001/002 | L |
| ZAWY-026 | Learning materials | Supabase Storage buckets, signed upload, mime/size validation, `content_assets` metadata, scan queue. | P0 | ZAWY-025 | AC-SEC-09, FR-LEARN-002 | M |
| ZAWY-027 | Enrollment | Implement `classes`, `enrollments`, teacher class scope, student visible courses. | P0 | ZAWY-025, ZAWY-016 | FR-LEARN-003, AC-RBAC-04 | M |
| ZAWY-028 | Assignments | Implement `assignments`, `submissions`, private storage, teacher review. | P0 | ZAWY-027, ZAWY-026 | FR-LEARN-004 | M |
| ZAWY-029 | Progress | Implement `progress_records`, completion rules, lesson→module→course rollups. | P0 | ZAWY-027 | FR-LEARN-005/006 | M |
| ZAWY-030 | Teacher dashboard | Build teacher home: classes, assignments to review, quick create, scoped analytics links. | P0 | ZAWY-028, ZAWY-029, ZAWY-020 | `11` dashboards, AC-RBAC-04 | M |
| ZAWY-031 | Student dashboard | Build student home: next lesson, progress, assignments, accessibility shortcut. | P0 | ZAWY-029, ZAWY-020 | `11` dashboards, AC-A11Y-02 | M |
| ZAWY-032 | Public products + revalidation | Add `/products` listing with status filters, tag CMS reads, trigger revalidation from admin publish. | P1 | ZAWY-012, ZAWY-020 | FR public site, stale-content check | M |

---

## Epic 3 — ZAWY ACCESS / i18n hardening

| ID | Feature / Story | Engineering task | Priority | Depends on | Acceptance | Effort |
|---|---|---|---|---|---|---|
| ZAWY-036 | Preference UI | Build accessibility settings UI wired to profile; apply across all modules. | P0 | ZAWY-018, ZAWY-020 | FR-ACCESS-001/002 | M |
| ZAWY-037 | Current a11y fixes | Close A11Y-01..12: skip targets, labels, live regions, menu aria, nested markup, logo name, `lang`, focus/dialog. | P0 | ZAWY-019 | AC-A11Y-01, AC-A11Y-02 | M |
| ZAWY-038 | AT test evidence | Execute NVDA/JAWS/VoiceOver/TalkBack and keyboard/zoom/reduced-motion scenarios. | P0 | ZAWY-037, ZAWY-050 | AC-A11Y-03..05, AC-A11Y-08..10 | M |
| ZAWY-039 | RTL/LTR parity | Audit logical utilities, date/calendar behavior, bidi isolation, English parity in all screens. | P0 | ZAWY-019, ZAWY-020 | AC-I18N-02..06 | M |

---

## Epic 4 — ZAWY ASSESS

| ID | Feature / Story | Engineering task | Priority | Depends on | Acceptance | Effort |
|---|---|---|---|---|---|---|
| ZAWY-033 | Question bank | Implement banks/questions with types, options, accessibility metadata, draft/published states. | P0 | ZAWY-017, ZAWY-026 | FR-ASSESS-001 | M |
| ZAWY-034 | Quiz attempts | Implement assessments, assessment_questions, attempts, answers, accommodations, submit flow. | P0 | ZAWY-033, ZAWY-029 | FR-ASSESS-002/003 | L |
| ZAWY-035 | Human-reviewed results | Implement `assessment_results` with review state; teacher review UI; no final automated decision. | P0 | ZAWY-034 | FR-ASSESS-004, AC-API-07 | M |

---

## Epic 5 — ZAWY CONNECT and family workflows

| ID | Feature / Story | Engineering task | Priority | Depends on | Acceptance | Effort |
|---|---|---|---|---|---|---|
| ZAWY-040 | Messaging | Implement conversations, participants, messages with relationship-scoped RLS and audit. | P0 | ZAWY-016, ZAWY-027 | FR-CONNECT-001, AC-RBAC-02..06 | L |
| ZAWY-041 | Notifications | Implement in-app notifications + mail adapter; announcement publishing with scoped audience. | P1 | ZAWY-040, ZAWY-051 | FR-CONNECT-002/003 | M |
| ZAWY-042 | Parent dashboard | Build child switcher, progress summaries, messages, consent status; only linked children. | P0 | ZAWY-029, ZAWY-040, ZAWY-043 | US-D01, AC-RBAC-03 | M |

---

## Epic 6 — ZAWY SPECIALIST (limited)

| ID | Feature / Story | Engineering task | Priority | Depends on | Acceptance | Effort |
|---|---|---|---|---|---|---|
| ZAWY-043 | Governance records | Implement guardians, student_guardians, consent_records, privacy_requests, student_profiles with minimization. | P0 | ZAWY-016, ZAWY-015 | AC-PRIV-01..05, AC-GOV-05 | L |
| ZAWY-044 | Specialist notes/goals | Implement learning_goals, goal_progress, specialist_notes, interventions with expiring grants and no-diagnosis guard. | P1 | ZAWY-043 | FR-SPEC-001..004, AC-RBAC-05 | M |

---

## Epic 7 — ZAWY ANALYTICS

| ID | Feature / Story | Engineering task | Priority | Depends on | Acceptance | Effort |
|---|---|---|---|---|---|---|
| ZAWY-045 | Reports and exports | Implement student/class/org report queries, CSV export job, chart text alternatives, audit on export. | P0 | ZAWY-029, ZAWY-034, ZAWY-017 | FR-ANALYTICS-001..003, AC-RBAC-01..08 | M |

---

## Epic 8 — ZAWY CONTENT / AI / monetization (gated)

| ID | Feature / Story | Engineering task | Priority | Depends on | Acceptance | Effort |
|---|---|---|---|---|---|---|
| ZAWY-046 | Content library | Implement content_assets/variants/reviews with accessibility metadata and creator/reviewer workflow. | P1 | ZAWY-026, ZAWY-017 | FR-CONTENT-001..003 | M |
| ZAWY-047 | AI governance | Implement AI adapter, prompt/output minimization, `ai_suggestions`, human approval UI, no-diagnosis assertions. | P2 | ZAWY-046, ZAWY-010, ZAWY-002 | AC-API-07, FR-AI-001/002 | L |
| ZAWY-048 | Subscriptions | Implement plans, entitlements, subscriptions, usage_records, invoices, webhook verification, server-side checks. | P1 | ZAWY-014, ZAWY-017 | AC API entitlement tests, `12` | L |

---

## 15. Dependency order summary

```text
ZAWY-001/002/003
  → ZAWY-004/005/006/007/008
  → ZAWY-009/010/011/012
  → ZAWY-013/014/015/016/017/018/019/020
  → ZAWY-021/022/023/024/049/050
  → ZAWY-025..031 + ZAWY-036..039
  → ZAWY-033..035 + ZAWY-040..045
  → ZAWY-046/047/048 (gated)
  → ZAWY-053/054
```

Do not reorder tasks that establish tenant isolation, authorization, migration, or accessibility foundations ahead of feature work.
