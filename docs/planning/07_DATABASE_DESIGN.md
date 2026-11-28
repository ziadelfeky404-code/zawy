# 07 — Database Design

**Status:** Target normalized design. No database or production data was modified during planning.

---

## 1. Current schema assessment

`supabase/schema.sql:1-348` contains 12 tables supporting a marketing site:

`site_settings`, `homepage_sections`, `products`, `vision_mission`, `why_us_items`, `who_we_serve`, `pilot_program`, `contact_info`, `contact_messages`, `pilot_requests`, `media_assets`, `admin_profiles`.

### Implemented
- Enums for product/message/pilot status (`13-23`).
- RLS enabled on all tables (`194-205`).
- Public reads filtered by `is_published` for CMS tables (`208-230`).
- Admin-only CRUD loop for CMS tables (`242-288`).
- Seed data for public content (`301-348`).
- Idempotent object creation (`IF NOT EXISTS`, `DO ... EXCEPTION`, `ON CONFLICT DO NOTHING`).

### Broken / risky
- `pilot_program` has no singleton constraint; public `.single()` can fail on multiple rows.
- `media_assets.is_public` is not honored by RLS; `created_by` has no FK.
- `site_settings` public SELECT is unfiltered.
- Anonymous direct `INSERT` into `contact_messages`/`pilot_requests` bypasses API controls (`252-253`, `261-262`).
- No DELETE policies for PII tables.
- `admin_profiles` self-UPDATE can change role; no explicit `WITH CHECK`.
- `is_admin()` lacks pinned `search_path`; no tenant awareness.
- No explicit indexes beyond PK/UNIQUE; no `updated_at` triggers.
- SQL/TypeScript drift: timestamps/status typed non-null in TS but nullable in SQL; no `MediaAsset` interface; hand-written types not generated.

### Missing for ecosystem
No tenants, organizations, branches, memberships, users beyond `auth.users`, students, guardians, courses, lessons, enrollments, assessments, notes, messages, notifications, consent, audit, subscriptions, or localization tables.

---

## 2. Design principles

1. UUID primary keys on all new entities.
2. Every operational table has `tenant_id` except explicitly platform-global tables.
3. Composite uniqueness includes `tenant_id` where keys are tenant-scoped.
4. Foreign keys with explicit `ON DELETE` behavior.
5. `created_at`/`updated_at` default `now()` plus trigger-maintained `updated_at`.
6. RLS enabled and tested with `anon`, `authenticated`, and service roles.
7. Child data minimized: age bands/grade levels preferred over exact DOB; no medical diagnosis fields.
8. Soft delete + retention window for PII; hard delete/anonymize afterward.
9. Localized text in variant tables, not inline translated columns.
10. Migrations are versioned, transactional, repeatable, and have rollback notes.

---

## 3. Target ERD (logical)

```mermaid
erDiagram
  AUTH_USERS ||--o| USER_PROFILES : has
  AUTH_USERS ||--o{ ORGANIZATION_MEMBERS : member_of
  ORGANIZATIONS ||--o{ BRANCHES : has
  ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : has
  ORGANIZATIONS ||--o{ STUDENTS : owns
  ORGANIZATIONS ||--o{ CLASSES : has
  BRANCHES ||--o{ CLASSES : has

  STUDENTS ||--o{ STUDENT_GUARDIANS : linked_to
  GUARDIANS ||--o{ STUDENT_GUARDIANS : linked_to
  STUDENTS ||--o{ ENROLLMENTS : enrolled_in
  CLASSES ||--o{ ENROLLMENTS : contains
  COURSES ||--o{ MODULES : has
  MODULES ||--o{ LESSONS : has
  COURSES ||--o{ ENROLLMENTS : has
  LESSONS ||--o{ ASSIGNMENTS : has
  ASSIGNMENTS ||--o{ SUBMISSIONS : receives

  QUESTION_BANKS ||--o{ QUESTIONS : contains
  ASSESSMENTS ||--o{ ASSESSMENT_QUESTIONS : uses
  ASSESSMENTS ||--o{ ASSESSMENT_ATTEMPTS : attempted_by
  ASSESSMENT_ATTEMPTS ||--o{ ANSWERS : contains

  STUDENTS ||--o{ LEARNING_GOALS : has
  LEARNING_GOALS ||--o{ GOAL_PROGRESS : tracked_by
  STUDENTS ||--o{ SPECIALIST_NOTES : receives
  STUDENTS ||--o{ CONSENT_RECORDS : governed_by

  CONVERSATIONS ||--o{ MESSAGES : contains
  USERS ||--o{ NOTIFICATIONS : receives
  CONTENT_ASSETS ||--o{ CONTENT_VARIANTS : localized_as
  CONTENT_ASSETS ||--o{ CONTENT_REVIEWS : reviewed_by

  SUBSCRIPTIONS ||--o{ USAGE_RECORDS : metered_by
  PLANS ||--o{ SUBSCRIPTIONS : subscribed_to
  USERS ||--o{ AUDIT_LOGS : acts
  ORGANIZATIONS ||--o{ AUDIT_LOGS : scoped_to
```

Hardware/device/RFID tables are intentionally excluded by the software-only directive.

---

## 4. Table definitions

Notation: `PK` primary key, `FK` foreign key, `UQ` unique, `IDX` index.

### 4.1 Platform / CORE

| Table | Key columns | Constraints / notes |
|---|---|---|
| `organizations` | `id PK`, `name`, `slug`, `locale_default`, `timezone_default`, `status`, `created_at`, `updated_at` | `UQ(slug)`; platform-global but tenant root. |
| `branches` | `id PK`, `tenant_id FK`, `name`, `code`, `address_ref`, `is_active` | `UQ(tenant_id, code)`. |
| `user_profiles` | `user_id PK/FK auth.users`, `tenant_id FK nullable`, `full_name`, `avatar_url`, `locale`, `timezone`, `status`, `created_at`, `updated_at` | One global profile; tenant membership separate. |
| `roles` | `id PK`, `code`, `scope` (`platform|tenant|branch`), `name`, `is_system` | `UQ(code)`. Seeded role catalog. |
| `permissions` | `id PK`, `code`, `module`, `description` | `UQ(code)`. |
| `role_permissions` | `role_id FK`, `permission_id FK` | Composite PK. |
| `organization_members` | `id PK`, `tenant_id FK`, `user_id FK`, `role_id FK`, `branch_ids UUID[]`, `status`, `invited_by`, `accepted_at` | `UQ(tenant_id, user_id)`; `IDX(user_id, status)`. |
| `support_grants` | `id PK`, `tenant_id`, `actor_user_id`, `support_user_id`, `purpose`, `expires_at`, `revoked_at` | Time-limited consent for support access. |
| `accessibility_profiles` | `id PK`, `tenant_id nullable`, `user_id FK nullable`, `name`, `settings JSONB`, `is_default` | Settings validated by JSON schema; user override wins. |
| `feature_flags` | `id PK`, `key`, `description`, `default_value`, `scope JSONB` | `UQ(key)`. |
| `audit_logs` | `id PK`, `tenant_id`, `actor_user_id`, `action`, `resource_type`, `resource_id`, `outcome`, `request_id`, `metadata JSONB`, `created_at` | Append-only; `IDX(tenant_id, created_at)`, `IDX(actor_user_id, created_at)`. |
| `platform_settings` | `id PK`, `key`, `value JSONB`, `is_public`, `updated_at` | `UQ(key)`; replaces unbounded public `site_settings` exposure. |

### 4.2 Students and governance

| Table | Key columns | Constraints / notes |
|---|---|---|
| `guardians` | `id PK`, `tenant_id FK`, `user_id FK nullable`, `full_name`, `email`, `phone`, `relationship_type` | Minimal PII; `UQ(tenant_id, email)` where non-null. |
| `students` | `id PK`, `tenant_id FK`, `branch_id FK nullable`, `student_code`, `display_name`, `age_band`, `grade_level`, `locale`, `status`, `created_at`, `updated_at` | `UQ(tenant_id, student_code)`; no DOB/disability diagnosis by default. |
| `student_guardians` | `student_id FK`, `guardian_id FK`, `relationship`, `is_primary`, `can_consent`, `created_at` | Composite PK; `IDX(guardian_id)`. |
| `consent_records` | `id PK`, `tenant_id`, `student_id FK`, `guardian_id FK`, `purpose`, `version`, `granted_at`, `withdrawn_at`, `locale` | `IDX(student_id, purpose)`. |
| `privacy_requests` | `id PK`, `tenant_id`, `subject_type`, `subject_id`, `kind (export|delete)`, `status`, `requested_by`, `completed_at` | Audited workflow. |

### 4.3 LEARN

| Table | Key columns | Constraints / notes |
|---|---|---|
| `courses` | `id PK`, `tenant_id FK`, `title`, `slug`, `description`, `locale`, `status`, `owner_user_id`, `created_at`, `updated_at` | `UQ(tenant_id, slug)`; `IDX(tenant_id, status)`. |
| `course_localizations` | `course_id FK`, `locale`, `title`, `description` | PK(course_id, locale). |
| `modules` | `id PK`, `tenant_id`, `course_id FK`, `title`, `position`, `is_published` | `UQ(course_id, position)`. |
| `lessons` | `id PK`, `tenant_id`, `module_id FK`, `title`, `content_ref`, `media_ref`, `position`, `accessibility_metadata JSONB`, `status` | `UQ(module_id, position)`. |
| `enrollments` | `id PK`, `tenant_id`, `course_id FK`, `student_id FK`, `class_id FK nullable`, `status`, `enrolled_at` | `UQ(course_id, student_id)`; `IDX(student_id, status)`. |
| `classes` | `id PK`, `tenant_id`, `branch_id FK`, `name`, `code`, `teacher_ids UUID[]` | `UQ(tenant_id, code)`. |
| `assignments` | `id PK`, `tenant_id`, `lesson_id FK`, `class_id FK`, `title`, `instructions`, `due_at`, `status` | `IDX(class_id, due_at)`. |
| `submissions` | `id PK`, `tenant_id`, `assignment_id FK`, `student_id FK`, `payload JSONB`, `file_refs UUID[]`, `status`, `submitted_at` | `UQ(assignment_id, student_id)` if one attempt; adjust for retries. |
| `progress_records` | `id PK`, `tenant_id`, `student_id FK`, `resource_type`, `resource_id`, `status`, `completed_at` | `UQ(student_id, resource_type, resource_id)`; `IDX(student_id, status)`. |

### 4.4 ASSESS

| Table | Key columns | Constraints / notes |
|---|---|---|
| `question_banks` | `id PK`, `tenant_id`, `name`, `locale`, `owner_user_id` | `UQ(tenant_id, name)`. |
| `questions` | `id PK`, `tenant_id`, `bank_id FK`, `type`, `prompt`, `options JSONB`, `answer_key JSONB`, `accessibility_metadata JSONB`, `status` | No diagnosis fields. |
| `assessments` | `id PK`, `tenant_id`, `course_id FK nullable`, `title`, `template_id`, `status`, `config JSONB` | `UQ(tenant_id, title)`. |
| `assessment_questions` | `assessment_id FK`, `question_id FK`, `position`, `points` | Composite PK. |
| `assessment_attempts` | `id PK`, `tenant_id`, `assessment_id FK`, `student_id FK`, `started_at`, `submitted_at`, `accommodations JSONB`, `status` | `IDX(student_id, assessment_id)`. |
| `answers` | `id PK`, `attempt_id FK`, `question_id FK`, `payload JSONB`, `is_correct nullable`, `review_state` | Correctness hidden until review where configured. |
| `assessment_results` | `id PK`, `tenant_id`, `attempt_id FK`, `score`, `review_state`, `reviewed_by`, `reviewed_at`, `feedback_ref` | Human review required before final. |

### 4.5 SPECIALIST

| Table | Key columns | Constraints / notes |
|---|---|---|
| `student_profiles` | `student_id PK/FK`, `tenant_id`, `educational_summary`, `support_needs JSONB`, `reviewed_by`, `updated_at` | Sensitive; explicit grants required. |
| `learning_goals` | `id PK`, `tenant_id`, `student_id FK`, `goal_text`, `target_date`, `status`, `created_by` | `IDX(student_id, status)`. |
| `goal_progress` | `id PK`, `tenant_id`, `goal_id FK`, `value`, `note_ref`, `recorded_by`, `recorded_at` | `IDX(goal_id, recorded_at)`. |
| `specialist_notes` | `id PK`, `tenant_id`, `student_id FK`, `author_id FK`, `note_type`, `body_ref`, `is_confidential`, `created_at` | Educational documentation; no diagnosis. |
| `interventions` | `id PK`, `tenant_id`, `student_id FK`, `plan_ref`, `action`, `start_at`, `end_at`, `outcome_ref` | Human-managed records. |
| `iep_documents` | `id PK`, `tenant_id`, `student_id FK`, `version`, `status`, `document_ref`, `approved_by` | Post-MVP; `UQ(student_id, version)`. |

### 4.6 CONNECT

| Table | Key columns | Constraints / notes |
|---|---|---|
| `conversations` | `id PK`, `tenant_id`, `type`, `student_id FK nullable`, `class_id FK nullable`, `created_by`, `created_at` | Participant table enforces access. |
| `conversation_participants` | `conversation_id FK`, `user_id FK`, `role_in_conversation`, `last_read_at` | Composite PK; `IDX(user_id)`. |
| `messages` | `id PK`, `tenant_id`, `conversation_id FK`, `sender_id FK`, `body`, `sent_at`, `edited_at` | `IDX(conversation_id, sent_at)`. |
| `announcements` | `id PK`, `tenant_id`, `class_id FK nullable`, `author_id`, `title`, `body`, `locale`, `published_at` | `IDX(tenant_id, published_at)`. |
| `notifications` | `id PK`, `tenant_id`, `user_id FK`, `type`, `payload JSONB`, `read_at`, `created_at` | `IDX(user_id, read_at)`. |

### 4.7 CONTENT and existing CMS

| Table | Key columns | Constraints / notes |
|---|---|---|
| `content_assets` | `id PK`, `tenant_id nullable`, `kind`, `file_ref`, `title`, `owner_id`, `status` | Platform/tenant shared. |
| `content_variants` | `asset_id FK`, `locale`, `title`, `body_ref`, `alt_text`, `transcript_ref`, `caption` | PK(asset_id, locale); accessibility metadata required. |
| `content_reviews` | `id PK`, `asset_id FK`, `reviewer_id`, `decision`, `notes`, `created_at` | Review history append-only. |
| existing CMS tables | as in `schema.sql:29-124` | Keep for public site; add `is_public` scope to settings, singleton key to `pilot_program`, FK on `media_assets.created_by`, and honor `is_public`. |
| `contact_messages` / `pilot_requests` | existing | Add `tenant_id nullable`, `consent_ref`, `ip_hash`, `retention_until`, `deleted_at`; revoke anon INSERT; add DELETE policy. |

### 4.8 Subscriptions and AI

| Table | Key columns | Constraints / notes |
|---|---|---|
| `plans` | `id PK`, `code`, `name`, `interval`, `is_active`, `metadata JSONB` | `UQ(code)`. |
| `plan_entitlements` | `plan_id FK`, `feature_key`, `limit_value`, `is_unlimited` | Composite PK. |
| `subscriptions` | `id PK`, `account_type`, `account_id`, `plan_id FK`, `status`, `trial_ends_at`, `current_period_end`, `provider_ref` | `IDX(account_type, account_id, status)`. |
| `usage_records` | `id PK`, `subscription_id FK`, `feature_key`, `quantity`, `period_start`, `period_end` | `IDX(subscription_id, feature_key, period_start)`. |
| `invoices` | `id PK`, `subscription_id FK`, `provider_ref`, `amount_ref`, `status`, `issued_at` | No card data. |
| `ai_suggestions` | `id PK`, `tenant_id`, `requested_by`, `kind`, `prompt_ref`, `output_ref`, `review_state`, `reviewed_by` | Never final/graded/published without review. |

---

## 5. Relationships and foreign keys

Rules:

- `tenant_id` FK to `organizations(id)` on every tenant-owned table.
- `ON DELETE RESTRICT` for parent records in use (organizations, courses, assessments).
- `ON DELETE CASCADE` for owned child rows (modules, answers, messages).
- `ON DELETE SET NULL` for optional actor references where audit history must survive.
- All actor FKs point to `auth.users(id)` or `user_profiles(user_id)`.
- `media_assets.created_by` gains FK to `user_profiles`.
- `products.image_url` becomes a reference to `content_assets`/Storage path where practical.

---

## 6. Indexing strategy

| Table | Index | Reason |
|---|---|---|
| CMS published tables | `(is_published, display_order)` | Public list queries |
| `products` | `(is_published, status, display_order)` | Filtered product lists |
| `contact_messages` | `(status, created_at)` | Admin filter/order |
| `pilot_requests` | `(status, created_at)` | Admin filter/order |
| `audit_logs` | `(tenant_id, created_at)`, `(actor_user_id, created_at)` | Investigations |
| `students` | `(tenant_id, branch_id, status)` | Tenant/branch listings |
| `enrollments` | `(student_id, status)`, `(course_id, status)` | Progress queries |
| `submissions` | `(assignment_id, status)` | Teacher review queues |
| `assessment_attempts` | `(student_id, assessment_id, submitted_at)` | Result lookup |
| `notifications` | `(user_id, read_at, created_at)` | Inbox |
| `messages` | `(conversation_id, sent_at)` | Timeline |
| `content_variants` | `(locale, status)` | Localized publication |

Avoid over-indexing low-cardinality columns; measure with `EXPLAIN ANALYZE` after pilot volume.

---

## 7. Multi-tenancy strategy

1. `organizations` is the tenant root.
2. Every tenant-owned table has `tenant_id`, indexed.
3. Tenant-scoped unique keys are composite with `tenant_id`.
4. `organization_members` maps users to tenants/branches/roles.
5. RLS uses `has_tenant_membership(tenant_id)` and `has_tenant_permission(tenant_id, permission_code)`.
6. `is_admin()` is retained/renamed for public CMS only; education authorization uses tenant-aware functions.
7. Service role bypasses RLS only in trusted jobs and must set/verify `tenant_id`.
8. Global tables (`roles`, `permissions`, `plans`, platform settings) are readable to authenticated services and writable only by Super Admin.

---

## 8. Data isolation strategy

| Scenario | Mechanism |
|---|---|
| Parent → child | `student_guardians` membership + RLS predicate |
| Teacher → class/student | `classes.teacher_ids` / assignment scope + RLS |
| Specialist → student | explicit grant with expiry + purpose |
| Org → own data only | `tenant_id` predicate on all queries and policies |
| Student → own records | `student_id = auth student id` |
| Support → case only | `support_grants` with expiry + audit |
| Public → CMS published only | `is_published = true` and public scope |
| Public forms | no SELECT; server-only INSERT after hardening |

Cross-tenant resources return `404` where resource existence is sensitive.

---

## 9. Migration strategy

Current single `schema.sql` must be replaced by `supabase/migrations/<timestamp>_*.sql`.

| Phase | Migration | Notes |
|---|---|---|
| M0 | Baseline snapshot of current schema | Tag current live schema; do not overwrite. |
| M1 | Transaction wrapper + helper functions | `set_updated_at()`, hardened `is_admin()`/CMS alias. |
| M2 | Fix current defects | Pilot singleton key, media FK + public policy, settings scope, DELETE policies, direct-insert revocation. |
| M3 | Platform settings + generated types | Remove TS drift. |
| M4 | CORE tenant tables | organizations, branches, members, roles/permissions, profiles, audit. |
| M5 | Students/governance | guardians, consents, privacy requests. New student data only after M5. |
| M6 | LEARN tables | courses → lessons → enrollments → assignments/submissions/progress. |
| M7 | ASSESS tables | banks, questions, attempts, answers, results. |
| M8 | CONNECT tables | conversations, messages, notifications. |
| M9 | CONTENT/CMS separation | Content library; keep public CMS isolated. |
| M10 | Billing + AI governance | plans, subscriptions, usage, AI suggestions. |
| M11 | Specialist (post-MVP) | student profiles, goals, notes, interventions, IEP. |

Each migration includes:

- `BEGIN; ... COMMIT;`
- Idempotent guards or strict version check.
- Up + rollback note.
- RLS policy changes in the same transaction.
- Generated type update.
- Staging test evidence before production.

---

## 10. Data retention and deletion

| Record class | Proposed handling | Needs confirmation |
|---|---|---|
| Public form PII | Retain for pilot follow-up window; delete/anonymize afterward | Legal |
| Student profiles | Retain while enrollment active; archive then purge | Legal/Product |
| Assessment attempts | Retain for reporting window; anonymize after | Product |
| Messages | Retain for course/tenant term; deletion workflow | Legal |
| Audit logs | Longer retention, minimal PII | Security/Legal |
| Consent records | Retain proof after withdrawal | Legal |
| Backups | Follow deletion requests per documented exception policy | Legal/Ops |

Implement soft delete (`deleted_at`) + purge job + audit proof. Hard delete only through approved workflow.

---

## 11. SQL/TypeScript alignment

- Run `supabase gen types typescript` after every migration.
- Replace hand-written `src/types/supabase.ts` with generated `Database` types.
- Remove duplicate local interfaces in `ContactForm.tsx` and `PilotProgram.tsx`.
- Add `MediaAsset` and role union types.
- Use `Json` type for JSONB and validate shapes with Zod at service boundaries.
- SQL columns with defaults should be `NOT NULL` where TS assumes non-null.

---

## 12. Verification checklist

- [ ] RLS enabled on every new table.
- [ ] Anon cannot read PII or insert directly into protected tables.
- [ ] Cross-tenant queries return no rows test.
- [ ] Parent/teacher/specialist scope tests pass.
- [ ] Migration applies to empty DB and previous schema.
- [ ] Rollback tested in staging.
- [ ] Generated types committed and typecheck passes.
- [ ] Indexes validated with representative queries.
- [ ] Retention/deletion job tested on synthetic data.
