# 06 — System Architecture

## 1. Current architecture assessment

The repository is a **Next.js BaaS application**, not a layered service architecture:

- Presentation: App Router server components + client islands; admin entirely client-side.
- API: two public POST route handlers.
- Data: Supabase Postgres accessed directly from server/public/browser clients.
- Authorization: RLS + client guard; no server-side authorization layer.
- Caching: ISR 60 seconds, no tags/on-demand revalidation.
- Deployment: Vercel functions + Supabase.

This is a sound starting point for the public site and early MVP, but it cannot safely scale to ten modules, multi-tenancy, child data, and audited role-based workflows without introducing explicit module boundaries and a service layer.

---

## 2. Target architecture principles

1. **Modular monolith first** — one deployable Next.js application with strict source/domain boundaries.
2. **Supabase remains system of record** — Postgres/Auth/Storage; no new database technology without an ADR.
3. **Backend authority** — authorization, validation, and audit live in server code + RLS, never in UI.
4. **Tenant-aware from day one** — every operational row carries `tenant_id` and is RLS-scoped.
5. **Accessibility and i18n are platform services** — not per-page features.
6. **Async work behind an interface** — simple queue initially; provider can change.
7. **Observability by default** — structured logs, request IDs, audit events.
8. **Reuse current UI/brand** — design system evolution, not replacement.

---

## 3. High-level target architecture

```mermaid
flowchart TB
  subgraph Clients
    Web[Next.js web app]
    Admin[Role dashboards]
  end

  subgraph Edge["Vercel Edge / CDN"]
    WAF[Rate limit + headers]
  end

  subgraph App["Next.js Modular Monolith"]
    Routes[Route handlers / server actions]
    Services[Domain services]
    AuthZ[Authorization context + policy]
    I18n[i18n + locale formatting]
    Access[Accessibility profile service]
    Audit[Audit event service]
    Jobs[Job dispatcher]
  end

  subgraph Data["Supabase"]
    Auth[Supabase Auth]
    DB[(Postgres + RLS)]
    Storage[(Object Storage)]
    Realtime[Realtime - optional]
  end

  subgraph External
    Mail[Mail adapter]
    Pay[Payment adapter]
    AI[AI adapter - governed]
    Monitor[Error/APM]
  end

  Web --> WAF --> Routes
  Admin --> WAF --> Routes
  Routes --> Services
  Services --> AuthZ
  Services --> I18n
  Services --> Access
  Services --> Audit
  Services --> DB
  Services --> Storage
  Services --> Jobs
  Jobs --> Mail
  Jobs --> Pay
  Services --> AI
  Routes --> Monitor
  Auth --> Routes
  Realtime -.optional.-> Admin
```

---

## 4. Application layers

| Layer | Responsibility | Must not do |
|---|---|---|
| Presentation | Render UI, collect input, apply locale/accessibility preferences | Decide authorization, call Supabase directly for educational data |
| Route/API | Authenticate, parse/validate request, map errors, rate-limit | Contain business rules |
| Service/domain | Enforce business rules, authorization context, transactions, audit | Know HTTP details |
| Data access | Typed queries, RLS-aware clients, repository functions | Accept client-supplied tenant/role |
| Integration | Mail/payment/AI/storage adapters | Leak provider types into domain |
| Jobs | Async notifications, exports, retries, webhooks | Run unbounded or unaudited PII work |

---

## 5. Module boundaries

| Module | Owns | Depends on | Data ownership |
|---|---|---|---|
| CORE | Identity, orgs, memberships, roles, preferences, audit, entitlements | Auth, DB | `users`, `organizations`, `memberships`, `user_preferences`, `audit_logs`, subscriptions |
| LEARN | Courses, modules, lessons, enrollments, assignments, submissions, progress | CORE, CONTENT, STORAGE | `courses`, `modules`, `lessons`, `enrollments`, `assignments`, `submissions`, `progress` |
| ACCESS | Accessibility preferences/profile application | CORE | `accessibility_profiles`, preference fields |
| ASSESS | Question bank, quizzes, attempts, results | CORE, LEARN | `questions`, `quizzes`, `attempts`, `answers`, `results` |
| SPECIALIST | Student educational profiles, goals, observations, notes | CORE, ACCESS, ASSESS | `student_profiles`, `goals`, `observations`, `interventions` |
| CONNECT | Conversations, messages, announcements, notifications | CORE, LEARN | `conversations`, `messages`, `announcements`, `notifications` |
| ANALYTICS | Read models/reports/exports | CORE, LEARN, ASSESS | `report_definitions`, `export_jobs` |
| CONTENT | Assets, localization, review workflow, accessibility metadata | CORE, STORAGE | `content_assets`, `content_variants`, `reviews` |
| AI | Suggestion adapters, governance | CORE, CONTENT | `ai_suggestions`, `ai_reviews` |
| Platform CMS | Public marketing site content | CORE admin identity | existing `products`, `homepage_sections`, etc. |

Cross-module access goes through service interfaces; no ad-hoc joins on another module's private tables.

---

## 6. Authentication flow

```mermaid
sequenceDiagram
  participant U as User
  participant App as Next.js
  participant Auth as Supabase Auth
  participant DB as Postgres/RLS

  U->>App: Sign in (email/password)
  App->>Auth: signInWithPassword
  Auth-->>App: session + cookies
  App->>Auth: getUser() server-side
  App->>DB: load profile, membership, role, preferences
  DB-->>App: authorization context
  App-->>U: role-aware dashboard
```

Requirements:

- Middleware refreshes sessions and protects authenticated routes.
- Cookies are secure, HTTP-only, SameSite appropriate.
- Privileged roles require MFA step-up.
- `auth.uid()` is the identity anchor for RLS.
- No service-role key in browser bundle.

---

## 7. Authorization flow

```mermaid
sequenceDiagram
  participant C as Client
  participant R as Route handler
  participant S as Service
  participant P as Policy resolver
  participant D as DB/RLS

  C->>R: Request resource
  R->>R: validate + authenticate
  R->>S: command(resourceId, actor)
  S->>P: can(actor, action, resource)
  P->>D: membership/grant/tenant checks
  D-->>P: allowed/denied
  alt denied
    S-->>R: Forbidden/NotFound
  else allowed
    S->>D: operation (RLS also applies)
    S->>Audit: record sensitive action
    S-->>R: result
  end
```

Policy formula:

```text
allowed =
  authenticated
  AND has_permission(role, action)
  AND tenant_match(actor, resource)
  AND scope_match(actor, resource)      // branch/class/student/grant
  AND consent_valid(actor, resource)
```

---

## 8. Data access strategy

- Keep Supabase JS for browser auth; use typed server clients for server code.
- Generate `Database` types from schema; remove hand-written flat interfaces as source of truth.
- Repository functions per module, e.g. `learnRepository.listCourses(context, filters)`.
- RLS policies are mandatory for every operational table.
- Service role only in trusted server/job contexts with explicit audit.
- No direct client `from('students')` access from admin pages.

---

## 9. Caching and revalidation

| Layer | Strategy |
|---|---|
| Public pages | ISR with tags (`products`, `site-settings`, `content`) |
| Admin edits | Call `revalidateTag`/`revalidatePath` on success |
| User preferences | Session-scoped cache, invalidated on update |
| Authorization context | Short-lived server cache keyed by user + session version |
| Query results | `unstable_cache` only for non-PII public data |
| Browser | Static assets immutable; API no-store for PII |

Keep time-based revalidation as fallback; on-demand is the primary freshness mechanism.

---

## 10. Background processing

Start simple:

```text
job_queue (id, type, payload, status, attempts, run_at, tenant_id, created_by)
worker process or scheduled server function
```

Initial jobs: email notification, data export, audit rollup, retry webhook, content scan.

Do not introduce Redis/Kafka/BullMQ until measured concurrency, retry complexity, or team boundaries justify it. The job interface abstracts the implementation.

---

## 11. File storage

- Supabase Storage buckets:
  - `public-assets` — marketing images, explicitly public.
  - `tenant-content` — private by default, signed URLs, tenant-scoped policies.
  - `submissions` — private, student/teacher scoped, retention applied.
- Upload flow: request signed upload URL → validate mime/size → upload → scan/queue → attach metadata.
- `media_assets` metadata table gets proper `tenant_id`, `created_by` FK, `is_public` honored by RLS.
- Never trust client file name/type.

---

## 12. Observability and error handling

- Structured log schema: `requestId`, `userId` (hashed where appropriate), `tenantId`, `module`, `action`, `status`, `durationMs`, `errorCode`.
- PII scrubbing before sending to monitoring provider.
- Error boundary per route group; localized user message + support reference.
- Audit events separate from operational logs; append-only.
- Alerts for auth failure spikes, rate-limit spikes, migration failures, error-rate regressions.

---

## 13. Deployment architecture

- Vercel hosts Next.js monolith; Supabase hosts DB/Auth/Storage.
- Preview deployments use test data; staging uses synthetic realistic data.
- Migrations run before app promotion.
- Single region close to Supabase initially; add edge caching rather than multi-region writes.
- Rollback = promote previous deployment + documented migration rollback.

See `15_DEPLOYMENT_STRATEGY.md`.

---

## 14. Technology decisions

| Decision | Choice | Justification |
|---|---|---|
| Frontend framework | Keep Next.js 15 App Router | Already live, team familiarity, SSR/ISR + route handlers fit MVP. |
| Backend framework | No NestJS in MVP | Route handlers + service layer suffice; introducing NestJS adds deployment complexity without current need. |
| ORM | No Prisma in MVP | Supabase RLS/PostgREST is already the data boundary; Prisma would need careful RLS bypass design. Revisit in ADR-008. |
| Database | Supabase Postgres | Existing data, Auth, RLS, Storage; strong fit for multi-tenancy with RLS. |
| Styling | Tailwind + shadcn primitives | Existing design system; fastest accessible path when corrected. |
| i18n | Dictionary layer + Intl, framework chosen by ADR | Avoid hardcoding; no need to rewrite routing for MVP if cookie/user preference suffices. |
| Jobs | DB-backed queue first | Minimal ops; interface allows later broker. |
| Microservices | Reject for now | No scaling/team-boundary evidence. |
| AI | Adapter + human review | Governance and no-diagnosis constraints. |

---

## 15. Migration from current to target

| Step | Change | Risk control |
|---|---|---|
| 1 | Add middleware + server auth context | Feature flag; no UI behavior change |
| 2 | Introduce `src/modules/*` service layer | Move one module at a time |
| 3 | Versioned migrations + generated types | Apply to staging first |
| 4 | Add tenant tables and `tenant_id` columns | Backfill synthetic tenant; RLS tests |
| 5 | Revoke public direct inserts; server-only writes | Monitor form traffic |
| 6 | Add i18n dictionaries and token migration | Arabic parity first, then English |
| 7 | Add CORE dashboards and LEARN module | Pilot with one tenant |
| 8 | Add CONNECT/ANALYTICS basics | Authorization matrix tests |
| 9 | Add token tags/on-demand revalidation | Stale-content checks |
| 10 | Review NestJS/Prisma decision after pilot | ADR with evidence |

---

## 16. Architectural risks

- Adding tenant_id after real student data exists — mitigate by Phase 2 tenant foundation.
- RLS complexity causing accidental lockout — mitigate with migration tests and role matrix.
- Monolith becoming a big ball of mud — mitigate with module ownership rules and import boundaries.
- Supabase service-role misuse — mitigate with secret scanning, code review, audit logs.
- Over-abstracting early — mitigate by ADRs and evidence-based introductions.
