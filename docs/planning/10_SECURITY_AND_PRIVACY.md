# 10 — Security and Privacy

**Classification:** Existing public-site safeguards are partially implemented; security architecture for an EdTech platform with child data is **not yet sufficient**.

This document defines the target controls. It does not modify credentials, database policies, or production data.

---

## 1. Threat model summary

| Threat | Current evidence | Target control |
|---|---|---|
| Anonymous spam / PII pollution | `contact_messages` and `pilot_requests` allow `WITH CHECK (true)` direct inserts (`supabase/schema.sql:252-253`, `:261-262`) bypassing app validation/rate limits. | Revoke anon INSERT; server-only service-role writes; edge + persisted rate limits; DB constraints. |
| Client-side admin bypass | Admin guard is client-only and checks profile existence, not role (`admin/layout.tsx:34-62`). | Server-side session/role verification, middleware, RLS, and API/service authorization. |
| Cross-tenant data leakage | No tenant tables or tenant predicates exist. | Tenant IDs on all operational tables, RLS membership functions, backend scope checks. |
| Privilege escalation | Own `admin_profiles` row is updatable (`schema.sql:274-275`); role not rechecked in UI. | Role changes admin-only + MFA + audit; immutable `role` for self-service; separate admin management API. |
| Secret exposure | `VERCEL_OIDC_TOKEN` previously leaked in Git history; local `.env.local` still contains it. History was purged and force-pushed, but rotation remains pending. | Rotate immediately; remove token from local env; use Vercel-managed env/secrets; scan CI. |
| Weak abuse fingerprint | `x-forwarded-for` trusted and client `started_at` used (`form-security.ts:9-13`, `:41-44`). | Platform-verified IP, server-side timing, persisted distributed limiter. |
| Unbounded data exposure | Admin queries unbounded; no pagination (`admin/*`). | Pagination, field allowlists, audit for PII reads. |
| Unsafe uploads | No upload flow yet; `media_assets` present but no storage policies. | Signed uploads, mime/size/scan checks, private-by-default buckets. |
| AI overreach | Unwired Genkit flow exists; no governance. | Human approval, no diagnosis, minimized prompt data, audit. |
| Supply chain | 75 advisories remain after upgrades, mostly dev/transitive Genkit/Otel; missing direct `genkit` dependency; unused `patch-package`. | Dependency policy, lockfile review, remove unused deps, monitored updates. |

---

## 2. Authentication

Target requirements:

- Supabase Auth remains the identity provider for MVP.
- Email/password with strong password policy and breached-password check where available.
- MFA required for Super Admin, Organization Owner, Organization Admin, Branch Manager, and Content Reviewer.
- Session cookies: `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict` where UX permits), rotation on privilege change.
- Server-side refresh via middleware; no cookie-write errors silently ignored.
- Failed-login monitoring with rate limit and lockout/backoff.
- Password reset and email verification flows with localized templates.

Current gaps: no middleware, no server-side `getUser()` on admin paths, no MFA enforcement, no password reset UI, cookie options implicit.

---

## 3. Authorization

- Deny-by-default RBAC + resource predicates.
- Backend resolves user, tenant, roles, branch/class/student grants from server state.
- RLS is the last line of defense; service-role keys used only in trusted server code/workers.
- Client-supplied role/tenant/status fields ignored.
- Cross-tenant child resources return `404` to avoid existence leakage.
- Privileged actions require step-up authentication.

See `04_USER_ROLES_AND_PERMISSIONS.md`.

---

## 4. Input validation and output safety

- Strict Zod schemas on every API route/server action.
- Max lengths matching database columns; rejection before hitting DB.
- URL allowlist for CMS links; reject `javascript:`, protocol-relative unsafe hosts.
- Escape/encode output; avoid `dangerouslySetInnerHTML` unless sanitized with a maintained sanitizer and audit trail.
- Structured errors; internal DB messages never returned to clients.
- Content Security Policy and security headers on Vercel (see `15_DEPLOYMENT_STRATEGY.md`).

---

## 5. Rate limiting and abuse prevention

Layered approach:

1. **Edge/CDN:** per-IP and per-route limits for public forms and auth endpoints.
2. **Application:** persisted limiter (e.g. Redis/Upstash or DB table) keyed by verified IP + form + action.
3. **Database:** constraints and trigger-based cooldown on `contact_messages`/`pilot_requests`.
4. **Honeypot/timing:** keep as supplementary signals only; never trust client timestamp as primary control.
5. **Monitoring:** alert on spikes, duplicate content, and repeated failed validation.

Malformed requests should be validated before consuming quota or counted separately to avoid trivial quota exhaustion.

---

## 6. Data minimization and child privacy

Rules:

- Do not store medical diagnoses or disability labels unless legally approved and clinically governed.
- Accessibility preferences are support needs, not medical records; still treated as sensitive.
- Store age band/grade level instead of exact DOB where possible.
- Guardian consent with purpose, version, locale, timestamp, and withdrawal.
- Student records linked only to tenant + authorized relationships.
- Support-agent access requires explicit, expiring consent.
- AI prompts exclude unnecessary child PII and are logged minimally.
- Data retention schedule per record class; deletion queue with audit.

---

## 7. Encryption and transport

- TLS 1.2+ enforced; HSTS preload considered after domain stability.
- Supabase encryption at rest inherited; verify project configuration.
- Service-role and OIDC secrets stored in Vercel encrypted environment variables, never in `.env.local` on developer machines unless specifically required and rotated.
- Secrets scanning in CI and pre-commit; no secret values in issue templates or docs.

---

## 8. Audit logging

Append-only log events:

- `auth.login`, `auth.mfa_enrolled`, `auth.role_changed`
- `tenant.member_invited`, `tenant.member_removed`
- `student.record_accessed`, `student.note_created`, `student.data_exported`
- `content.published`, `content.reviewed`
- `assessment.result_reviewed`
- `privacy.consent_granted/withdrawn`, `privacy.deletion_requested`
- `billing.entitlement_changed`

Each event: actor, tenant, resource, action, outcome, request ID, timestamp, minimal metadata. No raw PII in audit payloads.

---

## 9. Backup, recovery, and deletion

- Automated Postgres backups with tested restore drill.
- Point-in-time recovery target defined per environment.
- Deletion workflow: soft-delete → retention window → hard delete/anonymize → audit proof.
- Backups honor deletion requests according to legal policy; document exceptions.
- Incident runbook for suspected unauthorized PII access.

---

## 10. Legal and compliance review

| Regime | Relevance | Required action |
|---|---|---|
| Egyptian Personal Data Protection Law | Initial market and institutions in Egypt. | Legal review of child data, consent, processor agreements, cross-border transfer. |
| GDPR | Global/MENA expansion and any EU users. | DPA, DPIA, data subject rights, breach notification process. |
| COPPA | If under-13 users in the US are ever allowed. | Verifiable parental consent; restrict collection until reviewed. |
| WCAG/accessibility law | Public/institutional procurement may require conformance evidence. | Maintain audit reports and VPAT/ACR when ready. |

**Legal review is mandatory** before collecting child profiles, disability-related data, or payment information. This plan does not provide legal advice.

---

## 11. Current remediation priority

| Priority | Action | Evidence |
|---|---|---|
| P0 | Rotate leaked `VERCEL_OIDC_TOKEN` and Supabase keys; remove token from local env. | History purged but credentials remain valid until rotated. |
| P0 | Revoke direct anon INSERT on public form tables; move writes through server API. | `schema.sql:252-253`, `:261-262`. |
| P0 | Add server-side admin session + role verification and middleware refresh. | `admin/layout.tsx:34-62`; no middleware. |
| P1 | Harden `is_admin()` with pinned `search_path`; audit execute privileges. | `schema.sql:178-188`. |
| P1 | Add DELETE policies/flows for PII and consent/retention fields. | DB audit. |
| P1 | Add strict validation, length caps, JSON parse 400 handling. | `api/contact/route.ts`, `api/pilot/route.ts`. |
| P1 | Add persisted rate limiting and edge limits. | `form-security.ts:3-35`; `vercel.json:1-6`. |
| P2 | Remove unused deps/patch-package, add direct `genkit` dep or remove AI stub. | `package.json`, lockfile. |
| P2 | Add security headers, CSP, dependency scanning in CI. | `vercel.json` currently minimal. |

---

## 12. Verification gates

No production launch until:

1. Secret rotation is confirmed by the account owner.
2. Automated tests prove cross-tenant and role denial on backend paths.
3. Public form direct-insert attempts from an anon client fail.
4. Audit log captures sensitive reads/writes in test scenarios.
5. Dependency scan and manual review of high/critical advisories are documented.
6. Restore drill and deletion workflow pass on staging data.
