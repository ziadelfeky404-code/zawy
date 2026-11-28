# 08 — API Specification

**Status:** Target contract. Current implementation inventory is included and marked by status. No application code is to be written during this planning phase.

---

## 1. API principles

1. REST over HTTPS, JSON request/response bodies.
2. Versioned under `/api/v1/*`; existing `/api/contact` and `/api/pilot` remain compatibility routes during migration.
3. Deny-by-default authorization evaluated server-side.
4. Request validation with Zod or equivalent schema; unknown fields rejected.
5. Tenant context is derived from server session, never from client body/header.
6. Consistent error envelope and localized user-facing messages.
7. Every write that touches PII or role/entitlement data emits an audit event.
8. OpenAPI 3.1 is generated from schemas and available in development.

---

## 2. Conventions

### 2.1 Base URL and versioning

```text
Production: https://<deployment>/api/v1
Compatibility: /api/contact, /api/pilot
```

### 2.2 Auth

- `Authorization: Bearer <access_token>` for direct API clients.
- Browser requests use secure HTTP-only Supabase session cookies.
- Role/tenant context is resolved server-side from the session.

### 2.3 Headers

| Header | Purpose |
|---|---|
| `Content-Type: application/json` | Required for JSON writes |
| `X-Request-ID` | Optional correlation ID; echoed in response |
| `Accept-Language` | Locale negotiation (`ar`, `en`) |
| `Idempotency-Key` | Required for payment/entitlement writes and recommended for submissions |

### 2.4 Pagination

```json
{
  "data": [],
  "meta": { "page": 1, "pageSize": 25, "total": 100 },
  "links": { "next": "/api/v1/courses?page=2", "prev": null }
}
```

### 2.5 Error envelope

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "بيانات غير صحيحة",
    "details": [{ "field": "email", "code": "invalid_email" }],
    "requestId": "req_..."
  }
}
```

Standard codes: `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `PAYLOAD_TOO_LARGE`, `INTERNAL`, `SERVICE_UNAVAILABLE`.

---

## 3. Current endpoint inventory

| Endpoint | Method | Status | Notes |
|---|---|---|---|
| `/api/contact` | POST | implemented / needs refactor | Zod validation, honeypot, timing, in-memory limiter, insert to `contact_messages`. Missing length caps, strict parsing, JSON parse 400 handling, platform rate limit, CSRF/origin check. |
| `/api/pilot` | POST | implemented / needs refactor | Same pattern; insert to `pilot_requests`. `notes` field unused. |
| `/api/contact` | GET/HEAD | 405 by framework | Expected for write-only route. |
| All other API routes | — | missing | No read APIs, admin APIs, auth APIs, or health endpoint. |

**Critical current issue:** Supabase RLS permits anonymous direct `INSERT` into `contact_messages` and `pilot_requests` (`supabase/schema.sql:252-253`, `:261-262`), bypassing all application-layer controls. See `10_SECURITY_AND_PRIVACY.md`.

---

## 4. Target endpoint groups

### 4.1 Public / compatibility

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/pilot` | None + abuse controls | Pilot inquiry (backward compatible) |
| GET | `/api/v1/health` | None | Liveness/readiness (no secrets) |
| GET | `/api/v1/content/products` | None | Published product list |
| GET | `/api/v1/content/products/{slug}` | None | Published product detail |

### 4.2 Core / identity

| Method | Path | Permission | Purpose |
|---|---|---|---|
| POST | `/api/v1/auth/invitations` | `org.admin.invite` | Invite member |
| POST | `/api/v1/auth/invitations/{token}/accept` | Authenticated invitee | Accept invitation |
| GET | `/api/v1/users/me` | Authenticated | Current profile + preferences |
| PATCH | `/api/v1/users/me` | Self | Update profile |
| PUT | `/api/v1/users/me/accessibility` | Self | Update accessibility preferences |
| PUT | `/api/v1/users/me/locale` | Self | Update locale/timezone |
| GET | `/api/v1/organizations/{id}` | `org.read` | Organization detail |
| POST | `/api/v1/organizations` | `platform.org.create` | Create tenant (B2B/admin) |
| GET | `/api/v1/organizations/{id}/members` | `org.member.read` | Member list |
| POST | `/api/v1/organizations/{id}/branches` | `org.branch.create` | Create branch |

### 4.3 Learn

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET/POST | `/api/v1/courses` | `course.read/create` | List/create courses |
| GET/PATCH/DELETE | `/api/v1/courses/{id}` | `course.*` scoped | Course detail/update/archive |
| POST | `/api/v1/courses/{id}/modules` | `course.update` | Add module |
| POST | `/api/v1/modules/{id}/lessons` | `lesson.create` | Add lesson |
| GET/PATCH | `/api/v1/lessons/{id}` | `lesson.read/update` | Lesson detail/update |
| POST | `/api/v1/courses/{id}/enrollments` | `enrollment.create` | Enroll users |
| GET/POST | `/api/v1/assignments` | `assignment.read/create` | List/create assignments |
| POST | `/api/v1/assignments/{id}/submissions` | `submission.create` | Student submission |
| GET | `/api/v1/submissions/{id}` | `submission.read` scoped | Submission detail |
| POST | `/api/v1/lessons/{id}/complete` | `progress.write` | Mark completion |

### 4.4 Assess

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET/POST | `/api/v1/question-bank` | `question.read/create` | Questions |
| POST | `/api/v1/quizzes` | `quiz.create` | Create quiz |
| POST | `/api/v1/quizzes/{id}/attempts` | `attempt.create` | Start attempt |
| PATCH | `/api/v1/attempts/{id}` | Own attempt / teacher scope | Save answer |
| POST | `/api/v1/attempts/{id}/submit` | Own attempt | Submit |
| GET | `/api/v1/results/{id}` | Own/authorized | Result with review status |
| POST | `/api/v1/results/{id}/review` | `result.review` | Human review decision |

### 4.5 Connect

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET/POST | `/api/v1/conversations` | `message.read/create` scoped | List/create conversation |
| GET/POST | `/api/v1/conversations/{id}/messages` | Participant | Messages |
| POST | `/api/v1/announcements` | `announcement.create` | Class/org announcement |
| GET | `/api/v1/notifications` | Self | In-app notifications |
| PATCH | `/api/v1/notifications/{id}` | Self | Mark read |

### 4.6 Specialist

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/api/v1/students/{id}/profile` | `student.read` + authorization grant | Educational profile |
| POST | `/api/v1/students/{id}/observations` | `specialist.write` | Observation |
| GET/POST | `/api/v1/students/{id}/goals` | `specialist.write` | Learning goals |
| POST | `/api/v1/students/{id}/reports` | `specialist.write` | Report draft (human review) |

### 4.7 Analytics and privacy

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET | `/api/v1/analytics/student/{id}` | Self/parent/teacher scope | Progress summary |
| GET | `/api/v1/analytics/class/{id}` | Teacher/admin scope | Class overview |
| GET | `/api/v1/analytics/organization/{id}` | Org admin scope | Organization report |
| POST | `/api/v1/privacy/exports` | Self/org admin | Data export request (audited) |
| POST | `/api/v1/privacy/deletions` | Self/org admin | Deletion request (audited) |
| GET/POST | `/api/v1/consents` | Self/guardian | Consent record |

### 4.8 Content and AI governance

| Method | Path | Permission | Purpose |
|---|---|---|---|
| GET/POST | `/api/v1/content-assets` | `content.read/create` | Library assets |
| POST | `/api/v1/content-assets/{id}/submit-review` | Creator | Submit for review |
| POST | `/api/v1/content-assets/{id}/review` | Reviewer | Approve/reject |
| POST | `/api/v1/ai/suggestions` | Pilot role | AI suggestion (non-final, human required) |
| POST | `/api/v1/ai/suggestions/{id}/accept` | Reviewer/teacher | Human approval before use |

---

## 5. Validation and safety rules

- `.strict()` schemas; max lengths aligned with DB constraints.
- Normalize/trim strings; validate URLs against allowlists.
- File uploads use signed URLs with mime/size policy; malware scanning before publication.
- Rate limiting at edge + application + DB for public writes.
- Public forms must not be writable directly via anon PostgREST once hardened.
- No client-supplied `tenant_id`, `role`, `status`, `grade`, or `review_state` accepted.
- AI suggestion responses never include final grade, diagnosis, or publication state.

---

## 6. Authorization contract

Every protected endpoint executes:

```text
authenticate → resolve tenant/role/grants → validate resource ownership → run operation → audit
```

Cross-tenant access returns `404` for resource-hiding or `403` where policy disclosure is acceptable. The chosen default is `404` for child/student resources.

---

## 7. OpenAPI deliverables

- `openapi.yaml` generated from route schemas.
- Auth schemes documented (cookie + bearer).
- Examples for success, validation error, forbidden, and rate-limited responses.
- Contract tests generated for critical endpoints.
- Versioning policy: additive changes are non-breaking; removals require `/v2`.

---

## 8. Migration path from current endpoints

1. Keep `/api/contact` and `/api/pilot` working while adding `/api/v1` equivalents.
2. Move write path to server-only service-role insert; revoke anon direct INSERT.
3. Add edge rate limiting and persistence-backed limiter.
4. Add strict schema validation, request size limits, and structured errors.
5. Update public components to new endpoints with compatibility fallback.
6. Remove compatibility routes after monitoring shows zero traffic.
