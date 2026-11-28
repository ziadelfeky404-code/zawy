# 01 — Repository Audit

**Repository:** `D:\projects\zawy`  
**Git:** `master` at `865ca72`, synchronized with `origin/master` after forced history cleanup.  
**Method:** Read-only source/config inspection by four parallel audits (frontend, backend/deployment, database, accessibility/testing). No files, database, packages, or production data were modified during the audit. Working tree was clean at audit start.

---

## 0. Repository health summary

| Area | Verdict |
|---|---|
| Overall | A working Arabic-first marketing/CMS site with admin basics, not yet an EdTech platform. |
| Framework | Modern Next.js 15 / React 19 / TypeScript stack — sound foundation to keep. |
| Data | Supabase Postgres with 12 marketing/intake tables, RLS, seeds, hand-written TS types; no migrations. |
| Auth | Supabase Auth sign-in exists; server-side authorization and RBAC for education are missing. |
| Deployment | Vercel production deployment live; config minimal; secrets rotation still required. |
| Testing | No tests, CI, or a11y tooling. |
| Accessibility | RTL and some semantics exist; concrete WCAG 2.2 AA failures remain. |
| Security | Public forms and RLS partially protected; direct anon inserts and client-only admin guard are critical gaps. |
| Architecture debt | Marketing CMS tables cannot support the ten-module ecosystem without a CORE/LEARN data model. |

**Key conclusion:** Reuse the existing site stack and design language; do not treat the repository as greenfield. Build ZAWY CORE around it before adding educational modules.

---

## 1. Framework and programming languages

| Item | Evidence | Status |
|---|---|---|
| Next.js App Router 15.5.29 | `package.json:46`, lock `11248` | implemented |
| React / React DOM 19.2.1 | `package.json:48,50` | implemented |
| TypeScript 5.7.3, strict, `@/*` alias | `tsconfig.json:2-23`, `package.json:64` | implemented |
| Tailwind CSS 3.4.17 + tailwindcss-animate | `tailwind.config.ts:3-104`, `postcss.config.mjs:1-8` | implemented |
| shadcn/ui-style Radix primitives | `components.json:1-21`, `src/components/ui/*` | implemented, mostly unused |
| Supabase SSR 0.5.2 / supabase-js 2.105.4 installed | `package.json:38-39`, lock `7241`, `7267` | needs verification (version pairing) |
| Genkit 1.44.0 + Google GenAI plugin | `package.json:15`, `src/ai/genkit.ts:1-7` | partial, unwired |
| Node.js runtime for API routes | inferred from Next route handlers | implemented |
| No separate backend language/service | `src/app/api/**` only | missing for target scale |

---

## 2. Frontend architecture

### Implemented
- Server root layout with `lang="ar" dir="rtl"`, metadata, OpenGraph, skip link (`src/app/layout.tsx:4-64`).
- Public homepage is a server component with ISR `revalidate = 60` (`src/app/page.tsx:21,28-65`).
- Client islands: `Navbar`, `Hero`, `PilotProgram`, `ContactForm`, `Footer`, `Logo`.
- Server sections: `About`, `Products`, `WhyUs`, `WhoWeServe`, `Vision`.
- Product detail, privacy, and terms pages are server/static (`products/[slug]/page.tsx:20-30`, `privacy/page.tsx`, `terms/page.tsx`).
- Admin is entirely client-side: `'use client'` in layout and all pages; data fetched in `useEffect`.
- Shared primitives exist for Button, Card, Input, Textarea, Badge, Table, Dialog, Select.

### Needs refactor / broken
- `force-dynamic` declared inside client admin pages is ignored (`.next/prerender-manifest.json` shows static shells).
- No `middleware.ts` despite `src/lib/supabase/server.ts:25` claiming middleware handles refresh.
- `/admin` has no page; direct visit 404s.
- `tailwind-merge` v3 with Tailwind v3 may mis-merge `cn()` output (`src/lib/utils.ts:4-6`).
- Physical utilities (`mr`, `right`, `text-right`) mixed with RTL-first layout; blocks LTR parity.
- Google Fonts `<link>` instead of `next/font`; no preload/self-hosting.
- `CardTitle` renders a `div`, so product titles are not headings (`src/components/ui/card.tsx:32-44`).
- No `loading.tsx`, `error.tsx`, `sitemap.ts`, `robots.ts`, or dynamic OG image routes.

---

## 3. Backend architecture

### Implemented
- No separate backend; Next.js route handlers + Supabase BaaS.
- Public reads use a module-level anon client (`src/lib/website-data.ts:13-28`).
- Two POST handlers: `/api/contact` (`src/app/api/contact/route.ts:13-70`) and `/api/pilot` (`src/app/api/pilot/route.ts:14-72`).
- Admin writes go directly from browser to Supabase with anon key.
- Server Supabase client exists (`src/lib/supabase/server.ts:4-33`) but `auth.getUser()` is never called.

### Needs refactor / missing
- No server action/API layer for admin operations; RLS is the only real boundary.
- No GET/read APIs, health endpoint, webhooks, or admin service layer.
- No request size limits, strict schemas, max lengths, origin/CSRF checks.
- `request.json()` failures become 500 instead of 400.
- `isHumanSubmission(body)` dereferences non-object bodies → 500 (`src/lib/form-security.ts:38`).
- Public writes can bypass the API entirely via anon PostgREST (see §13).

---

## 4. Database and ORM

### Implemented
- Single idempotent SQL script `supabase/schema.sql:1-348`.
- 12 tables: `site_settings`, `homepage_sections`, `products`, `vision_mission`, `why_us_items`, `who_we_serve`, `pilot_program`, `contact_info`, `contact_messages`, `pilot_requests`, `media_assets`, `admin_profiles`.
- Enums: `product_status`, `message_status`, `pilot_status` (`schema.sql:13-23`).
- RLS enabled on all tables (`schema.sql:194-205`) with published-content public reads and admin-only CMS writes (`208-288`).
- Seed content sufficient for homepage/product/pilot/contact rendering (`301-348`).

### Needs refactor / missing
- No `supabase/migrations/`, no transaction wrapper, no rollback/down scripts, no version tracking.
- No ORM; hand-written interfaces (`src/types/supabase.ts:1-132`) drift from SQL.
- No `MediaAsset` TS interface; timestamps/status fields typed non-null while SQL allows NULL.
- No explicit indexes beyond PK/UNIQUE; no `updated_at` triggers.
- No tenant/student/guardian/consent/audit tables.
- `pilot_program` has no singleton constraint; `.single()` consumer can break (`website-data.ts:124-128`).
- `media_assets.is_public` is never honored by RLS (`schema.sql:159` vs `278-288`).
- `site_settings` public SELECT has no scope filter (`schema.sql:208-209`).
- `admin_profiles` self-UPDATE has no role-limiting `WITH CHECK` (`schema.sql:274-275`).
- `is_admin()` SECURITY DEFINER lacks pinned `search_path` (`schema.sql:178-188`).

---

## 5. Authentication implementation

| Piece | Status | Evidence |
|---|---|---|
| Browser Supabase client | implemented | `src/lib/supabase/client.ts:3-7` |
| Server Supabase client | implemented but unused for auth | `src/lib/supabase/server.ts:4-33` |
| Sign-in page | implemented | `admin/signin/page.tsx:35-38` |
| Sign-out | implemented | `admin/layout.tsx:64-68` |
| Client admin guard | partial / broken | `admin/layout.tsx:34-62` checks profile existence, not role |
| Server admin guard | missing | no middleware, no `getUser()` on admin paths |
| MFA | missing | — |
| Password reset / signup UI | missing | — |
| Bootstrap | manual SQL only | `schema.sql:292-298` |
| RLS as real boundary | implemented / needs verification | global `is_admin()` only |

---

## 6. UI components and design system

### Reusable implemented primitives
`Button`, `Card`, `Input`, `Textarea`, `Badge`, `Table`, `Dialog`, `Select` are used by public/admin code.

### Present but unused
27 UI primitives including `accordion`, `alert-dialog`, `avatar`, `calendar`, `carousel`, `chart`, `checkbox`, `dropdown-menu`, `form`, `label`, `menubar`, `popover`, `progress`, `radio-group`, `scroll-area`, `sheet`, `skeleton`, `slider`, `switch`, `tabs`, `toast`, `toaster`, `tooltip`, `sidebar`; hooks `use-toast`, `use-mobile`; `placeholder-images` files; Genkit flow.

### Broken when enabled
- `chart.tsx` and `sidebar.tsx` reference undefined `--chart-*` / `--sidebar-*` tokens.
- Unused primitives contain English screen-reader text (`dialog.tsx:49`, `carousel.tsx:220,249`, `sidebar.tsx:282`).
- Admin custom sidebar duplicates unused `ui/sidebar.tsx`.
- Toast system exists but forms/admin hand-roll inline messages.

### Design tokens in use
- HSL CSS variables (`globals.css:6-48`), Tailwind mapping (`tailwind.config.ts:17-68`), radius `0.75rem`.
- Light palette ≈ older blueprint: primary `184 37% 42%`, background `180 20% 98%`, secondary/accent `162 33% 65%`.
- Fonts: IBM Plex Sans Arabic first, Inter fallback (`tailwind.config.ts:12-16`), loaded via Google `<link>` (`layout.tsx:51-54`).
- Dark tokens exist but no toggle.
- Master directive brand values differ from current tokens — see `11_UI_UX_SPECIFICATION.md` and `16_RISKS_AND_DEPENDENCIES.md`.

---

## 7. Routes and pages

| Route | Status | Notes |
|---|---|---|
| `/` | implemented / partial | CMS-driven + ISR 60 + hardcoded fallbacks |
| `/products/[slug]` | implemented / partial | ISR 60, 3 prebuilt slugs, no on-demand revalidation |
| `/privacy` | implemented | static, fully hardcoded |
| `/terms` | implemented | static, fully hardcoded |
| `/not-found` | partial | missing skip target, nested `<a><button>` |
| `/api/contact` | implemented / partial | POST only |
| `/api/pilot` | implemented / partial | POST only |
| `/admin` | missing | no landing page |
| `/admin/signin` | partial | redirects any authenticated user |
| `/admin/dashboard` | partial | duplicate count, latest cards are links only |
| `/admin/messages` | partial | no body/detail view, no unarchive |
| `/admin/pilot-requests` | partial | no description/notes display, terminal statuses |
| `/admin/products` | implemented / needs refactor | CRUD + publish toggle; a11y issues |
| `/admin/settings` | partial | edits have no public effect |
| `/sitemap.xml`, `/robots.txt` | missing | — |
| `loading.tsx`, `error.tsx` | missing | — |

---

## 8. API endpoints

Only two endpoints exist; both POST-only and public:

- `POST /api/contact`: Zod, honeypot, client timing, in-memory limiter, insert to `contact_messages`.
- `POST /api/pilot`: same pattern, insert to `pilot_requests`.

Missing: all read APIs, admin APIs, auth APIs, health check, OpenAPI, versioning, webhook handlers, file upload API.

---

## 9. Schema and migrations

See §4 and `07_DATABASE_DESIGN.md`. Critical classification: marketing CMS **implemented**; EdTech data model **missing**; migration strategy **missing**.

---

## 10. Dependencies

Direct dependencies by category:

- Framework: Next 15.5.29, React 19.2.1, React DOM 19.2.1.
- Supabase: `@supabase/ssr` 0.5.2, `@supabase/supabase-js` declared ^2.47.10 / installed 2.105.4.
- Validation: Zod 4.6.7.
- UI: 21 Radix packages, lucide-react, CVA, clsx, tailwind-merge 3.0.1, date-fns, react-day-picker, embla, recharts.
- Forms: react-hook-form + resolvers (only unused `ui/form.tsx`).
- AI: `@genkit-ai/google-genai`, `genkit-cli`; `genkit` imported directly but only transitive.
- Tooling: TypeScript, PostCSS, Tailwind, `patch-package` (no patches/postinstall), `dotenv` (Genkit dev only).
- Testing: none.

`npm audit` after upgrades: 75 advisories (mostly moderate/high; no critical), concentrated in Genkit/OpenTelemetry/transitive dev chains. Non-breaking fixes exhausted.

---

## 11. Deployment configuration

- Vercel `.vercel/project.json` linked; production domain live.
- `vercel.json:1-6` uses `npm install` despite lockfile; no headers, regions, env declarations, or function config.
- Firebase App Hosting `apphosting.yaml:1-7` sets `maxInstances: 1`; `metadata.json` stale Firebase Studio metadata.
- README is starter boilerplate.
- Git history purged of `zawy`, `zawy.rar`, `zawy.zip`; force-pushed; reflog/gc cleaned.
- `.env.local` still contains `VERCEL_OIDC_TOKEN`; rotation pending.
- Stale `site/` static export is gitignored and unused.

---

## 12. Testing infrastructure

**Missing:** no test script, test framework, test files, CI workflow, axe/Lighthouse/Playwright, coverage config. `lint` script exists but no ESLint dependency/config. `typecheck` and `build` are the only real gates and passed before planning.

---

## 13. Security issues

| Severity | Issue | Evidence |
|---|---|---|
| Critical | Direct anonymous INSERT bypasses API validation/abuse controls | `schema.sql:252-253`, `:261-262` |
| Critical | Admin authorization client-only; role not checked; global admin only | `admin/layout.tsx:34-62`; no middleware |
| High | Leaked credentials need rotation despite history purge | known incident; `.env.local` |
| High | No tenant model / resource-level authorization | no tenant tables |
| High | In-process, spoofable rate limiting and client-side timing gate | `form-security.ts:3-44` |
| Medium | Self-updatable admin role; `is_admin()` hardening gap | `schema.sql:178-188`, `:274-275` |
| Medium | No max lengths / strict schemas / JSON parse 400 | API routes |
| Medium | Raw provider errors shown to users | `admin/signin/page.tsx:41`, `admin/products/page.tsx:118,151,163` |
| Medium | Unvalidated CMS URLs | `Products.tsx:77-83`, `PilotProgram.tsx:64` |
| Low/Medium | Unused `dangerouslySetInnerHTML` in `ui/chart.tsx:80-98`; unused AI flow with unvalidated prompt inputs | — |

---

## 14. Accessibility issues

Implemented: global RTL/lang, skip link, many labels/aria-labels, focus-visible primitives, some semantic headings, hidden honeypots.

Broken/missing: contrast failures (`globals.css:13-22`, `ContactForm.tsx:140-142`), skip target absent on 404/admin, admin product labels unassociated, no live-region status messages, custom menu aria gaps, nested interactive markup, no reduced motion, missing `autoComplete`/`name`, English fragments without `lang`, unnamed logo, 3s timing check risk, no caption infrastructure, no a11y tests. No WCAG conformance claim is valid.

---

## 15. Technical debt

- Single `schema.sql` instead of migrations; generated types absent.
- Hand-written duplicate types and status/icon maps in 5 files.
- ~301 hardcoded Arabic strings; no i18n layer.
- 27 unused UI primitives + unused hooks/files/dependencies.
- `site_settings` admin editor is non-functional on public site.
- Dead `patch-package`, stale README/metadata/project name `nextn`.
- `revalidate = 60` without on-demand invalidation.
- `force-dynamic` in client pages ignored.
- Product images use `unoptimized`.
- Unbounded admin queries and poor admin UX detail views.

---

## 16. Incomplete features

- No CORE/LEARN/ACCESS/ASSESS/CONNECT/ANALYTICS modules for education.
- AI summary flow defined but unwired.
- Dashboard latest cards are links only; messages/pilot detail missing.
- Settings cannot create keys; public site ignores settings.
- Product detail ignores editable CTA fields.
- No email notifications, password reset, signup, or admin role management UI.
- No media upload UI despite `media_assets`.
- No sitemap/robots/error/loading boundaries.

---

## 17. Duplicate functionality

- Two near-identical form implementations (`ContactForm.tsx`, `PilotProgram.tsx`).
- Inline notification divs instead of unused Toaster.
- `statusLabels` in 5 files; `iconMap` in 2 files.
- Custom admin sidebar vs unused `ui/sidebar.tsx`.
- Native select in contact form vs `ui/select.tsx`.
- Navbar/Footer hardcoded link lists.
- `placeholder-images.json` duplicated under `src/lib` and `src/app/lib`.
- CMS seed copy duplicates component fallback copy.

---

## 18. Missing functionality

| Capability | Status |
|---|---|
| Multi-tenancy, organizations, branches | missing |
| Students, guardians, teachers, specialists | missing |
| Courses, lessons, enrollments, assignments, submissions | missing |
| Question banks, quizzes, attempts, results | missing |
| Accessibility profile engine | missing (only static RTL + tokens) |
| Scoped messaging/notifications | missing |
| Audit logs, consent, retention, deletion | missing |
| Subscriptions/entitlements/payments | missing |
| i18n ar/en | missing |
| Tests/CI/security headers | missing |
| Real images/media with captions | missing |

---

## 19. Classification summary

| Classification | Examples |
|---|---|
| Already implemented | Public site, product pages, legal pages, CMS reads, contact/pilot POST APIs, sign-in, basic admin CRUD, RLS, Vercel deployment |
| Partially implemented | Auth guard, admin pages, caching, dark tokens, design system adoption, form security, product CMS |
| Missing | EdTech modules, i18n, tests/CI, migrations, RBAC, tenant model, privacy flows, monitoring |
| Broken | `site_settings` public effect, skip targets, nested interactive markup, `force-dynamic` assumption, `/admin` route, contrast pairs |
| Needs refactoring | API validation, rate limiting, RLS/roles, generated types, duplicated forms/maps, hardcoded strings, dependencies |
| Needs verification | Live RLS, deployment env, RLS grants, `ar-SA` dates, product ISR, rendered WCAG, metadataBase domain, Supabase version pairing |

---

## 20. Reuse and refactor decisions

**Reuse:** Next.js App Router, React 19, TypeScript, Tailwind, used shadcn primitives, Supabase Auth/Postgres/RLS, public CMS tables, form endpoints, Arabic-first layout, Vercel project.

**Refactor before scaling:** migrations + generated types, server-side auth/authorization, strict API validation and abuse controls, i18n dictionaries, design tokens with AA contrast, shared form/status components, CMS settings wiring.

**Do not reuse as-is for EdTech:** global `admin_profiles` as RBAC, marketing CMS tables as learning schema, in-memory rate limiter as production abuse control, hand-written types as source of truth, client guard as security boundary.

**Preserve:** teal identity, IBM Plex Sans Arabic + Inter, rounded cards, generous whitespace, Arabic-first RTL, premium minimal feel.
