# 16 — Risks and Dependencies

## 1. Risk register

| ID | Risk | Type | Likelihood | Impact | Mitigation | Owner |
|---|---|---|---|---|---|---|
| R-01 | Leaked credentials still valid despite history purge | Security | High | Critical | Rotate `VERCEL_OIDC_TOKEN` and Supabase keys; remove local token; verify dashboard access logs | Account owner |
| R-02 | Anonymous direct inserts bypass form controls | Security | High | High | Revoke anon INSERT; server-only writes; edge/persisted/DB rate limits | Backend lead |
| R-03 | RLS misconfiguration exposes PII | Security/Data | Medium | Critical | Migration tests with anon/auth roles; service-layer authz; periodic RLS audit | Security lead |
| R-04 | Client-only admin guard treated as security | Security | High | High | Server-side middleware + role checks; remove reliance on UI guard | Backend lead |
| R-05 | Building EdTech on marketing CMS schema causes drift | Architecture | Medium | High | Separate CORE/LEARN tables; keep public CMS isolated; ADR review | Architect |
| R-06 | Accessibility added late becomes superficial | Product/Tech | High | High | ACCESS preferences in foundation; WCAG gates in CI and manual tests | A11y lead |
| R-07 | Hardcoded Arabic strings block i18n | Tech debt | High | Medium | Dictionary layer before feature expansion; i18n lint | Frontend lead |
| R-08 | Child data legal exposure | Legal | Medium | Critical | Legal review, consent, minimization, DPIA where applicable | Product/Legal |
| R-09 | AI feature used for diagnosis or final decisions | Product/Ethics | Medium | Critical | Human approval, no diagnosis, governance, no AI in MVP | Product owner |
| R-10 | No test/CI infrastructure slows delivery | Delivery | High | High | Build test pyramid in Phase 0–2; CI gates | Tech lead |
| R-11 | Single `schema.sql` cannot support iterative migrations | Delivery | High | High | Versioned migrations + rollback + generated types | Backend lead |
| R-12 | Over-engineering full ecosystem before validation | Product | High | High | Enforce MVP MoSCoW; phase gates; pilot feedback | PM |
| R-13 | Performance degradation from unoptimized images/bundles | Performance | Medium | Medium | `next/image`, code splitting, budgets | Frontend lead |
| R-14 | Multi-tenancy retrofitted after student data exists | Architecture | Medium | Critical | Tenant IDs and RLS before first student record | Architect |
| R-15 | Dependency advisories in Genkit/transitive packages | Supply chain | Medium | Medium | Remove unused deps, pin direct deps, waiver process | Backend lead |
| R-16 | Vercel/Supabase environment drift | Ops | Medium | Medium | Infra checklist, env audit, preview/staging parity | DevOps |
| R-17 | Brand token changes conflict with current identity | Design | Medium | Low/Medium | Token mapping, AA validation, stakeholder sign-off | Design lead |
| R-18 | Small team cannot deliver all MVP slices | Delivery | Medium | High | Sequence slices; reduce Should Have; document assumptions | PM |
| R-19 | External payment/email providers unavailable in market | Business | Medium | Medium | Provider abstraction and fallback | Product owner |
| R-20 | Real users cannot test assistive tech combinations | Validation | Medium | High | Recruit pilot users, AT testing budget, manual evidence | A11y lead |

---

## 2. Dependencies

### 2.1 Technical

| Dependency | Needed for | Status |
|---|---|---|
| Supabase Auth/Postgres | CORE, all data | Existing |
| Vercel deployment/history cleanup | Live public site | Existing; secrets rotation pending |
| Migration tool (`supabase db` or equivalent) | Versioned schema | Missing |
| Test DB isolation | Integration/authz tests | Missing |
| CI runner | All automated gates | Missing |
| Object storage policies | Learning materials/media | Missing |
| Email provider | Notifications/password reset | Missing |
| Payment provider adapter | Monetization | Missing/future |
| Error monitoring | Production operations | Missing |
| i18n dictionary tooling | Arabic/English parity | Missing |
| axe/Lighthouse/Playwright | A11Y/E2E gates | Missing |

### 2.2 Human / organizational

| Dependency | Needed for |
|---|---|
| Product owner sign-off on MVP and MoSCoW | Phase 1 onward |
| Legal review | Child data, consent, cross-border transfer, payments |
| Accessibility/AT testers | Release gate |
| Special education domain reviewer | Specialist/Assessment rules |
| Security reviewer | RLS, RBAC, abuse controls |
| Account owner credentials | Secret rotation and deployment |
| Pilot institutions | UAT and analytics validation |

---

## 3. Assumptions

1. Small senior team: 1 tech lead/architect, 2 full-stack engineers, 1 frontend/a11y engineer, fractional design/QA/security/legal.
2. Supabase free/pro tier can support initial pilots; scaling decision deferred.
3. Egypt pilot can begin with Arabic-first experience; English parity required before international expansion.
4. No hardware work is permitted.
5. No production data may be used for tests.
6. Vercel remains primary host unless cost/compliance forces change.

---

## 4. Unresolved decisions

| ID | Decision | Needed by |
|---|---|---|
| D-01 | Rotation confirmation for leaked credentials | Immediately |
| D-02 | Canonical brand token mapping and AA fixes | Phase 1 |
| D-03 | Public product names vs module names | Phase 1 |
| D-04 | Exact RBAC edge cases (branch staff, external specialists) | Phase 2 |
| D-05 | Child age range and COPPA applicability | Before student data |
| D-06 | Payment provider and pricing | Phase 8 |
| D-07 | Email/SMS provider for notifications | Phase 2/4 |
| D-08 | Whether Prisma/NestJS is ever introduced | After Phase 3 review |
| D-09 | Data retention periods per record class | Before pilot |
| D-10 | Custom domain and legal pages ownership | Launch |

---

## 5. Early warning indicators

- New hardcoded strings appearing after i18n layer exists.
- Any endpoint accepting `tenant_id`/`role` from client.
- Any migration applied to production without staging test.
- Any PII table without DELETE/retention path.
- Any AI output reaching final grade/status without review.
- axe serious violations increasing instead of decreasing.
- Admin bundle or public LCP exceeding budget.
- Backlog growth in “Should Have” while Must Have remains open.
