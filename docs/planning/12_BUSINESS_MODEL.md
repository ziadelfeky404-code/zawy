# 12 — Business Model

**Model:** Hybrid B2C + B2B SaaS. Prices are intentionally not invented; this document defines the architecture that can support future pricing decisions.

Initial market: Egypt. Expansion: MENA then international.

---

## 1. Revenue streams

| Segment | Offering | Notes |
|---|---|---|
| B2C |Free plan | Limited courses/progress; accessibility features must never be paywalled. |
| B2C |Family Premium | Multi-child profiles, advanced progress, messaging, reports. |
| B2B |Starter | Single organization, limited seats, core Learn/Connect/Analytics. |
| B2B |Professional | Multiple branches, content tools, reporting, integrations. |
| B2B |Enterprise | Custom limits, SSO/MFA policy, audit exports, SLA, onboarding. |
| Future |Training (Academy) | Teacher/specialist courses and certificates. |
| Future |Premium content | Localized accessible content packs. |
| Future |AI packages | Usage-based AI assistance with human approval; governed separately. |
| Future |Institutional integrations | LMS/SIS connectors after enterprise validation. |
| Future |Custom solutions | Enterprise services, not core roadmap. |

**Accessibility principle:** Core accessibility preferences and WCAG baseline are included in every plan. Advanced assistive tooling may be bundled into premium tiers, but removing accessibility from a free tier is not acceptable.

---

## 2. Subscription architecture

### 2.1 Entities

```text
Plan
  id, code, name, billing_interval, price_reference, is_active
  entitlement_overrides
PlanEntitlement
  plan_id, feature_key, limit_value, is_unlimited
Subscription
  id, account_type (user|organization), account_id, plan_id
  status, trial_ends_at, current_period_start/end, cancel_at_period_end
  payment_provider_reference
SubscriptionItem
  subscription_id, feature_key, quantity
UsageRecord
  subscription_id, feature_key, quantity, period_start/end, source
Invoice / PaymentAttempt (references only; no card data stored)
FeatureFlag
  key, description, default_value, rollout_scope
```

### 2.2 Statuses

```text
trialing → active → past_due → canceled
              ↓        ↑
            paused   restored
```

Rules:

- `past_due` enters grace period then restricted read-only mode.
- Cancellation preserves data for the retention window.
- Downgrade never deletes data immediately.
- Upgrade applies proration only through payment provider metadata; ZAWY stores references, not card details.
- Entitlements are resolved server-side on every protected action.

### 2.3 Entitlement checks

```text
resolve(account)
  → effective plan
  → plan entitlements + overrides
  → current usage in period
  → allow / deny / quota_exceeded
```

Examples of controlled limits: seats, courses, storage, assessment attempts, export frequency, AI suggestions, branded reports, API access.

---

## 3. B2C flow

1. User registers.
2. Free plan assigned automatically with trial of premium where configured.
3. User adds child profiles and links guardians.
4. Upgrade triggers payment provider checkout redirect.
5. Webhook updates subscription status with signature verification and idempotency.
6. Entitlement cache invalidated; UI reflects new limits.
7. Invoice stored as provider reference.

---

## 4. B2B flow

1. Organization Owner creates tenant.
2. Trial plan assigned with seat and feature limits.
3. Owner invites staff; seats consumed on acceptance.
4. Branch creation and reporting depend on plan.
5. Upgrade/downgrade processed by owner with MFA.
6. Enterprise contracts may be handled manually with entitlement overrides.
7. Organization-level usage reports available to owner/admin.

---

## 5. Payment abstraction

Define an interface with adapters; do not couple domain logic to a provider.

```text
PaymentGateway
  createCheckoutSession(account, plan, successUrl, cancelUrl)
  createPortalSession(account)
  handleWebhook(request) → verified event
  getSubscription(reference)
  cancelSubscription(reference)
```

MVP may implement no payments or one adapter; architecture must allow replacement.

---

## 6. Feature entitlement mapping

| Feature | Free B2C | Family Premium | Starter | Professional | Enterprise |
|---|---|---|---|---|---|
| Accessibility preferences | Included | Included | Included | Included | Included |
| Courses | Limited | Higher limit | Limited seats | Higher | Custom |
| Child profiles | Limited | Multiple | N/A (managed by org) | N/A | N/A |
| Parent messaging | Basic | Full | Included | Included | Included |
| Analytics | Basic own progress | Full family | Basic org | Advanced org | Custom reports |
| Content library | Read-only | Read-only | Shared | Creator/reviewer | Custom + localization |
| AI suggestions | Not included | Not included | Not included | Governed pilot | Governed pilot |
| Audit export | No | No | Limited | Included | Full |
| SSO / advanced MFA | No | No | No | Optional | Included |

Final values require product/pricing decisions.

---

## 7. Billing operations

- Webhook signature verification, replay protection, idempotency keys.
- Reconciliation job for missed webhooks.
- Dunning emails with localized templates.
- Invoice history visible to payer only.
- Refund/dispute status webhooks stored as references.
- Tax handling requires market-specific legal review.

---

## 8. Data implications

- Subscription state lives per user or organization, never per student.
- Usage records are tenant-scoped and auditable.
- Billing references are PII-adjacent; restrict access to owner/admin/support with consent.
- No card numbers, CVV, or full bank data stored in ZAWY databases.

---

## 9. Open business decisions

1. Exact prices and trial lengths per market.
2. Whether B2C Family Premium supports multiple guardians.
3. Whether Starter includes branches.
4. Seat definition: staff only or students too.
5. Payment provider per country (Egypt/MENA/international).
6. Tax/VAT handling and invoicing language.
7. Whether AI is bundled or separate.
