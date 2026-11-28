# 04 — User Roles and Permissions

**Principle:** Permissions are deny-by-default, enforced on the backend, scoped by tenant and resource relationship, and recorded in audit logs for sensitive actions.

Frontend visibility is UX only. It is never an authorization boundary.

---

## 1. Role catalog

| Role | Scope | Responsibilities | Restricted operations |
|---|---|---|---|
| Super Admin | Platform-wide | Platform settings, entitlements, global users, audit, incident response | Must use MFA; cannot act as another user without audited impersonation workflow |
| Organization Owner | One tenant | Owns organization, branches, staff, subscription, reports | Cannot access other tenants |
| Organization Admin | One tenant | Day-to-day tenant administration, users, classes | Cannot change platform-wide settings or billing ownership |
| Branch Manager | One or more branches in tenant | Branch operations, local reporting, staff coordination | Cannot see other branches unless explicitly granted |
| Teacher | Assigned classes | Courses, lessons, assignments, grades, class communication | Cannot see unassigned classes/students |
| Specialist | Authorized student records | Learning goals, observations, intervention records, reports | No medical diagnosis; only explicitly authorized students |
| Parent / Guardian | Linked children | Progress, messages, consent, payments where applicable | Only linked children; no access to other families |
| Student | Own records | Enrollment, lessons, submissions, own results/preferences | Cannot view other students' data |
| Content Creator | Tenant or platform content scope | Draft learning content and localized variants | Cannot publish without reviewer unless configured |
| Content Reviewer | Tenant or platform content scope | Approve/reject content, check accessibility metadata | Cannot silently bypass review history |
| Support Agent | Explicit, time-limited case scope | Read-only troubleshooting, guided user support | No child PII access without consent; all access audited |

---

## 2. Module access matrix

Legend: **RW** = read/write within scope, **R** = read within scope, **A** = approve/administer, **—** = no access.

| Role | CORE | LEARN | ACCESS | ASSESS | SPECIALIST | CONNECT | ANALYTICS | CONTENT | AI | ACADEMY |
|---|---|---|---|---|---|---|---|---|---|---|
| Super Admin | A | A | A | A | A | A | A | A | A (governance) | A |
| Organization Owner | A (tenant) | A | A (tenant defaults) | A | R/A | A | A | A | R | R |
| Organization Admin | RW | A | RW | A | R | A | A | RW | — | R |
| Branch Manager | RW (branch) | RW | RW | RW | R | RW | R | R | — | R |
| Teacher | R | RW (assigned) | RW (own) | RW | R (assigned) | RW | R (classes) | R | — | R |
| Specialist | R | R | RW (own + student support) | R | RW (authorized) | RW | R | R | — | R |
| Parent / Guardian | R (own/child links) | R (linked child) | RW | R (linked child) | R (shared summaries) | RW | R (linked child) | — | — | — |
| Student | R (own) | RW (enrolled) | RW (own) | RW (own attempts) | — | RW | R (own) | — | — | R |
| Content Creator | R | RW (drafts) | R | RW (drafts) | — | — | R | RW (drafts) | Suggestions only | RW |
| Content Reviewer | R | A | A (metadata checks) | A | — | — | R | A | Review only | A |
| Support Agent | R (case-scoped) | R (case-scoped) | R | R (case-scoped) | R (consent only) | R (case-scoped) | R (case-scoped) | R | — | — |

---

## 3. Resource-level authorization rules

| ID | Rule | Enforcement example |
|---|---|---|
| RA-01 | Parents can access only children linked in `student_guardians`. | Query filter `student_id IN (authorized child IDs)` in service + RLS using membership function. |
| RA-02 | Teachers can access only assigned classes/students. | Enrollment/class assignment check before lesson, submission, or result access. |
| RA-03 | Specialists can access only authorized student records. | Explicit authorization grant with purpose and expiry; no global specialist read. |
| RA-04 | Organizations cannot access other organizations' data. | `tenant_id` predicate on every operational table and RLS policy. |
| RA-05 | Students cannot access other students' information. | Ownership check on attempts, submissions, progress, messages. |
| RA-06 | Branch managers are restricted to granted branch IDs. | `branch_id IN (managed_branch_ids)` in RLS/service layer. |
| RA-07 | Content access respects tenant + publication + locale. | Drafts visible only to creator/reviewer; published variants visible by locale fallback. |
| RA-08 | Support access is time-limited and consented. | `support_grants` row with expires_at; audit every read. |
| RA-09 | Super admin actions are MFA-gated and audited. | Step-up auth check for role/entitlement changes. |
| RA-10 | AI actions never bypass human approval. | AI suggestion status cannot equal published/graded/approved. |

---

## 4. Enforcement architecture

### 4.1 Layers

1. **Edge / route layer:** authenticate request, parse input, reject malformed requests.
2. **Service layer:** load authorization context (user, tenant, role, grants), evaluate business policy, emit audit events.
3. **Data layer:** Postgres RLS using `auth.uid()` + tenant membership functions; service-role access only in trusted workers.
4. **UI layer:** hide unavailable actions, but re-check on every server action/API request.

### 4.2 Authorization context

Every authorized request resolves:

```text
user_id
tenant_id (may be null for platform-scoped users)
active_role(s)
branch_ids
class_ids
authorized_student_ids
locale / accessibility profile
consent grants
```

This context is derived server-side; client-supplied role/tenant claims are ignored.

---

## 5. Permission model

Use RBAC for coarse role capability plus ABAC/resource predicates for fine scope.

```text
permission(role, action, resource_type)
AND scope(user, resource)
AND tenant_match(user, resource)
AND consent_valid(user, resource)
```

Example:

```text
Teacher may UPDATE Assignment
AND assignment.class_id IN teacher.class_ids
AND assignment.tenant_id = teacher.tenant_id
```

---

## 6. Role lifecycle

| Event | Rule |
|---|---|
| Invitation | Admin invites by email; role assigned with tenant/branch scope. |
| Acceptance | User signs in and accepts terms/privacy notice. |
| Role change | Requires admin + audit log + MFA for privileged roles. |
| Suspension | Sessions revoked; access denied immediately in service and RLS. |
| Deletion | User data anonymized/deleted per retention policy; audit retained in minimized form. |
| MFA enrollment | Required before Super Admin, Org Owner, Org Admin activation. |

---

## 7. Current repository implications

Verified current state:

- Only a global `admin_profiles` table with `admin`/`super_admin` exists for site CMS access.
- `is_admin()` is global and not tenant-aware.
- Public forms allow anonymous inserts; admin reads are protected.
- There is no student, guardian, teacher, organization, membership, or branch table.

Required refactor sequence:

1. Keep the current public-site admin role for CMS only during Phase 0–2.
2. Add CORE identity/tenant tables with tenant-aware role checks.
3. Replace global `is_admin()` usage for educational data with `has_tenant_permission(tenant_id, permission)`.
4. Preserve `is_admin()` or rename it to `is_cms_admin()` to avoid ambiguity.
5. Add authorization integration tests before any student data is stored.

---

## 8. Audit requirements

Log the following with actor, tenant, resource, timestamp, request ID, and outcome:

- Role/permission changes.
- Student record access by specialists/support.
- PII export or deletion.
- Published content changes affecting learners.
- Assessment result changes.
- Subscription/entitlement changes.
- Failed authorization attempts on sensitive resources.

Audit logs are append-only and intentionally exclude unnecessary PII.

---

## 9. Open decisions

1. Whether Organization Owner can create branches without Super Admin approval.
2. Whether specialists are tenant employees or external authorized professionals.
3. Whether parents can pay directly in B2C mode without an organization.
4. Exact expiry policy for support-consent grants.
5. Whether branch managers may manage staff or only view branch operations.
