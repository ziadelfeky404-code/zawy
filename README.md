# ZAWY

Software-only learning platform for children with diverse learning needs. Arabic-first RTL with
full English/LTR parity, built as a modular monolith on Next.js and Supabase.

> **Scope note:** CORE, LEARN, ACCESS, ASSESS, CONNECT, limited SPECIALIST, parent workflows and
> ANALYTICS are in the MVP. CONTENT, AI, monetization, hardware integrations and clinical
> diagnosis features are gated or excluded (see `docs/planning/03_MVP_SCOPE.md` and
> `docs/planning/00_IMPLEMENTATION_BACKLOG.md`). No WCAG compliance is claimed without the
> assistive-technology and pilot evidence described in `docs/operations/launch-checklist.md`.

## Stack

- Next.js 15 (App Router, server components, route handlers), React 19, TypeScript
- Supabase Postgres/Auth/Storage with tenant-aware RLS and server-side authorization
- Tailwind CSS 3 + shadcn/ui primitives, IBM Plex Sans Arabic / Inter
- Zod validation, Vitest, ESLint, Playwright-ready structure
- Vercel deployment (no static export; API routes are real serverless functions)

## Quick start

Requirements: Node.js ≥ 20, npm, and a Supabase project for anything beyond the public pages.

```bash
npm ci
cp .env.local.example .env.local   # fill in real values; never commit .env.local
npm run dev                        # http://localhost:3000
```

`?lang=ar|en` is the canonical locale entry point. Middleware persists it to `NEXT_LOCALE`,
removes the query parameter and redirects; the cookie then drives server and client copy.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Development server on port 3000 |
| `npm run build` / `npm start` | Production build / serve |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` / `npm run lint:fix` | ESLint |
| `npm run test` / `test:watch` / `test:coverage` | Vitest |
| `npm run migrations:check` | Versioned migration order and naming |
| `npm run i18n:check` | ar/en key parity, placeholders, no hardcoded UI literals |
| `npm run rtl:check` | No physical direction utilities outside shadcn primitives |
| `npm run security:scan` | Secret scan across tracked files |
| `npm run env:check` | Required environment variable validation |
| `npm run validate` | All of the above plus a production build |

Run `npm run validate` before opening a pull request. CI runs the same gates on every push and
PR (`.github/workflows/ci.yml`) with placeholder Supabase values for the build step.

## Environment

See `.env.local.example`. Rules:

- Only `NEXT_PUBLIC_*` values may reach the browser.
- `SUPABASE_SERVICE_ROLE_KEY` is server-only and used through `src/lib/supabase/admin.ts`.
- `SUPABASE_DB_URL` is for migrations on CI/admin machines, never Vercel functions.
- `NOTIFICATION_MAIL_WEBHOOK_URL` and `OBSERVABILITY_WEBHOOK_URL` are optional. When unset,
  delivery is recorded as `skipped` and structured logs go to stdout — no external service is
  claimed.
- `VERCEL_OIDC_TOKEN` must never exist in a local env file; Vercel supplies deployment
  credentials.

Dependency advisories and accepted waivers are tracked in `docs/DEPENDENCY_ADVISORIES.md`.

## Database and authorization

- Versioned SQL lives in `supabase/migrations/`; apply in filename order. `npm run migrations:check`
  guards naming and order. Each down path is documented as a rollback note in the migration.
- `src/types/database.ts` is the generated-style `Database` type; update it with every schema
  change so queries stay typed.
- Security authority is Supabase RLS plus server-side authorization in `src/lib/**`. Client
  guards are UX only, never a security boundary.
- Privileged and PII actions append to `audit_logs` via `appendAuditEvent()`.
- Specialist access uses expiring, relationship-scoped grants
  (`has_specialist_grant(tenant, student, area)`). Revoked and expired grants deny immediately.
  Specialist records contain educational observations only — no diagnosis fields or language.

## Architecture

```
src/app/                 App Router pages and API route handlers
src/components/          UI primitives (shadcn), shared forms, i18n provider, panels
src/lib/                 Server services, validation, auth context, Supabase clients
src/i18n/                Dictionaries, Intl helpers, locale server helpers
src/types/               Generated-style database types
supabase/migrations/     Versioned schema, RLS, functions, grants
scripts/                 Deterministic check scripts used by CI
docs/planning/           Product requirements, architecture, decisions, acceptance criteria
docs/operations/         Runbooks for backup/restore and launch readiness
```

Services own their queries and authorization; route handlers only parse input, call a service
and localize errors. Validation is strict (`z.strictObject`) and rejects unknown fields.

## Accessibility and i18n

- `src/i18n/dictionaries.ts` is the single source of UI copy; the i18n checker forbids hardcoded
  literals in `src/`.
- Logical Tailwind utilities only; RTL/LTR parity is enforced by `npm run rtl:check`.
- Preferences are applied pre-paint from `localStorage` and persisted to
  `accessibility_profiles` for signed-in users.
- `data-text-size`, `data-contrast` and `data-reduced-motion` attributes on `<html>` drive the
  accessibility CSS.
- The target is WCAG 2.2 AA. Evidence is tracked in
  `docs/operations/launch-checklist.md`; no compliance claim is made before it is complete.

## Deployment

Vercel is the deployment target. `vercel.json` defines security headers and build settings.
Use `npm ci`. Configure env in the Vercel dashboard, verify preview/staging/production
separation, and confirm that no stale static `site/` export is deployed.

Rollback and migration procedures: `docs/planning/15_DEPLOYMENT_STRATEGY.md`.
Backup drill: `docs/operations/backup-restore-drill.md`.
Launch gate: `docs/operations/launch-checklist.md`.
