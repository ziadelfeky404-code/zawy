# 18 — Architecture Decisions

Each ADR records context, decision, alternatives, and consequences. Status values: **Accepted** (current baseline), **Proposed** (needs sign-off), **Deferred** (revisit with evidence).

---

## ADR-001 — Keep Next.js App Router as the application framework

**Status:** Accepted  
**Context:** Live site uses Next.js 15.5.29 App Router, React 19, TypeScript, ISR, and route handlers. Rebuilding would delay all product work.  
**Decision:** Keep Next.js for the modular monolith; add a service layer instead of a second framework.  
**Alternatives:** NestJS-only API + separate frontend; full rewrite.  
**Consequences:** Need discipline to keep client components thin; server boundaries must be enforced in review.  
**Revisit:** If route/API complexity or team boundaries justify separate services.

---

## ADR-002 — Keep Supabase as database/auth/storage for MVP

**Status:** Accepted  
**Context:** Supabase Auth, Postgres, RLS, and Storage already exist; keys and policies are configured.  
**Decision:** Supabase remains system of record. Use Auth, Postgres, RLS, Storage, and generated types.  
**Alternatives:** Self-hosted Postgres + custom auth; Firebase; other BaaS.  
**Consequences:** Must design around RLS and avoid service-role shortcuts; generated types become mandatory.  
**Revisit:** Compliance/cost/latency evidence in later phases.

---

## ADR-003 — Modular monolith, not microservices

**Status:** Accepted  
**Context:** Ten modules are planned, but team size and scale are early. Microservices add ops and data-consistency cost.  
**Decision:** One deployable app with module boundaries (`src/modules/*`) and service interfaces.  
**Alternatives:** Microservice per ecosystem product.  
**Consequences:** Requires import-boundary lint/review; scaling is vertical/horizontal of one app initially.  
**Revisit:** Proven bottleneck or independent team ownership.

---

## ADR-004 — Do not introduce NestJS in MVP

**Status:** Accepted  
**Context:** Master directive suggests NestJS for new projects; this project is not new.  
**Decision:** No NestJS in MVP. Route handlers + domain services provide sufficient structure.  
**Alternatives:** Add NestJS now alongside Next.js.  
**Consequences:** Fewer deployments; less built-in DI/OpenAPI tooling. Compensate with explicit services, Zod schemas, OpenAPI generation.  
**Revisit:** After Phase 3, if API surface/job complexity warrants.

---

## ADR-005 — Do not introduce Prisma in MVP

**Status:** Accepted  
**Context:** Prisma is proposed for greenfield; current security model relies on Supabase RLS/PostgREST. Prisma often connects as a privileged role and can bypass RLS.  
**Decision:** Use typed Supabase clients/repositories and generated database types.  
**Alternatives:** Prisma with careful RLS/session variables.  
**Consequences:** Fewer migrations conveniences; use SQL migrations and generated types.  
**Revisit:** If query complexity and type tooling justify an ORM with RLS-safe design.

---

## ADR-006 — Software-only scope

**Status:** Accepted  
**Context:** Seed copy mentions Braille/RFID-style products; master directive excludes hardware.  
**Decision:** No ESP32/Arduino/PCB/RFID/device integrations in roadmap or schema.  
**Alternatives:** Include device tables now.  
**Consequences:** Marketing copy may remain historical; product naming must be clarified.  
**Revisit:** New explicit business decision.

---

## ADR-007 — Accessibility is a platform service, not a toolbar

**Status:** Accepted  
**Context:** A late accessibility overlay would not satisfy integrated personalization.  
**Decision:** `ZAWY ACCESS` preferences live in user profile and are applied by shared layout/components/services.  
**Alternatives:** Third-party overlay widget.  
**Consequences:** More foundational work; consistent behavior across modules.  
**Revisit:** Never for core approach; vendors may assist testing only.

---

## ADR-008 — WCAG 2.2 AA with evidence before claims

**Status:** Accepted  
**Context:** Static audit shows contrast, labels, live regions, skip targets, and focus gaps.  
**Decision:** AA is a release gate with automated + manual + AT evidence; no conformance claim without evidence.  
**Alternatives:** Claim compliance based on component library.  
**Consequences:** Test recruitment and design fixes required.  
**Revisit:** Target higher conformance only after AA is stable.

---

## ADR-009 — Arabic and English from the foundation

**Status:** Accepted  
**Context:** ~301 hardcoded Arabic strings and physical RTL utilities exist.  
**Decision:** Introduce dictionaries/Intl and logical CSS properties before expanding features.  
**Alternatives:** English later via translation of hardcoded strings.  
**Consequences:** Refactor existing components; i18n lint.  
**Revisit:** Add languages after ar/en parity.

---

## ADR-010 — Backend authority: RLS + service-layer authorization

**Status:** Accepted  
**Context:** Current admin guard is client-only; RLS is the real boundary.  
**Decision:** Every protected operation authenticates server-side, resolves policy, then applies RLS. Frontend hides UI only.  
**Alternatives:** Trust client role checks.  
**Consequences:** More server code/tests; safer child data handling.  
**Revisit:** No.

---

## ADR-011 — Revoke direct anonymous form inserts

**Status:** Accepted / implementation pending  
**Context:** Public RLS `WITH CHECK (true)` bypasses Zod, honeypot, timing, and rate limits.  
**Decision:** Public users submit only through API routes using server-only credentials; direct anon INSERT denied.  
**Alternatives:** Keep direct inserts and rely on DB triggers only.  
**Consequences:** Requires server write path and key management; abuse controls become effective.  
**Revisit:** Never for production.

---

## ADR-012 — Versioned SQL migrations replace single `schema.sql`

**Status:** Accepted  
**Context:** Current file is idempotent for object creation but cannot evolve or roll back schema safely.  
**Decision:** `supabase/migrations/<timestamp>_*.sql`, transactional up migrations, rollback notes, generated types after each.  
**Alternatives:** Continue editing schema.sql.  
**Consequences:** Migration discipline required.  
**Revisit:** No.

---

## ADR-013 — Tenant-aware RBAC replaces global admin profile for education

**Status:** Accepted  
**Context:** `admin_profiles` global `admin/super_admin` fits public CMS, not organizations/branches/classes/students.  
**Decision:** Keep CMS admin alias; add CORE roles/permissions/memberships with tenant-scoped policy functions.  
**Alternatives:** Add more global roles.  
**Consequences:** Larger CORE phase; safer isolation.  
**Revisit:** No.

---

## ADR-014 — AI remains human-supervised and non-diagnostic

**Status:** Accepted  
**Context:** Existing Genkit flow is unwired; master directive forbids autonomous diagnosis/high-impact decisions.  
**Decision:** AI outputs are suggestions with review state; no final grade/diagnosis/publication without human approval.  
**Alternatives:** Automate assessment summaries.  
**Consequences:** Slower AI rollout; governance UI needed.  
**Revisit:** Only with legal/domain approval.

---

## ADR-015 — Brand tokens from master directive, validated for AA

**Status:** Proposed  
**Context:** Master colors differ from live HSL tokens and older blueprint.  
**Decision:** Migrate to `#2B6B74`, `#255A61`, `#F8F9FA`, `#FF6B6B`, `#37B24D` via tokens while preserving teal identity and typography; fix contrast before adoption.  
**Alternatives:** Keep current tokens unchanged; adopt older blueprint.  
**Consequences:** Visual QA across public/admin; design sign-off required.  
**Revisit:** After stakeholder confirmation.

---

## ADR-016 — Reuse existing UI primitives and remove dead duplicates later

**Status:** Accepted  
**Context:** 8 primitives are used; 27 are unused, some broken.  
**Decision:** Reuse used primitives, extend when needed; remove or repair unused ones module by module.  
**Alternatives:** Replace shadcn/ui with a new design system.  
**Consequences:** Less churn; debt remains visible until cleaned.  
**Revisit:** After design-system audit.

---

## ADR-017 — Simple DB-backed job queue first

**Status:** Accepted  
**Context:** Notifications, exports, retries, and webhooks need async processing.  
**Decision:** Start with a DB-backed queue + interface; no Redis/Kafka until measured need.  
**Alternatives:** Managed queue now.  
**Consequences:** Simpler ops; limited throughput initially.  
**Revisit:** Load test evidence.

---

## ADR-018 — Vercel + Supabase deployment remains primary

**Status:** Accepted  
**Context:** Production deployment live on Vercel; Supabase holds data/auth.  
**Decision:** Keep this topology; harden config (`npm ci`, headers, env/secrets, monitoring).  
**Alternatives:** Firebase App Hosting (config exists but minimal).  
**Consequences:** Need Vercel-specific rate limiting/header config.  
**Revisit:** Cost/compliance decision.

---

## ADR-019 — Separate dashboards by role

**Status:** Accepted  
**Context:** One generic dashboard would hide critical tasks for students, parents, teachers, specialists, and admins.  
**Decision:** Six role-specific dashboard homes sharing primitives.  
**Alternatives:** Single configurable dashboard.  
**Consequences:** More screens; better task focus and authorization clarity.  
**Revisit:** After pilot feedback.

---

## ADR-020 — Secret rotation is a hard launch gate

**Status:** Accepted  
**Context:** History was purged, but leaked credentials may still be valid.  
**Decision:** No production hardening sign-off until OIDC/Supabase rotation confirmed.  
**Alternatives:** Assume history purge is sufficient.  
**Consequences:** Requires dashboard access by account owner.  
**Revisit:** No.
