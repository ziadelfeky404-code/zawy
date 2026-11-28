# Backup and restore drill (ZAWY-052 / AC-OPS-05)

**Status:** Procedure ready — **not executed**. Supabase dashboard/DB access is required.
**Owner:** Platform engineering. **Evidence destination:** `docs/operations/evidence/`.

This document is a runbook, not evidence. Do not record a pass until the steps below have been
performed against the real staging project and the evidence files exist.

## Proposed targets (pending business sign-off — do not present as approved)

| Metric | Proposal | Basis |
|---|---|---|
| RPO | ≤ 24 h with automated daily backups; ≤ 5 min if PITR is enabled on the chosen plan | Supabase plan capabilities must be verified first |
| RTO | ≤ 4 h for staged restore of schema + synthetic fixture data | Includes migration replay and smoke checks |

The business owner must approve or replace these targets before launch. Until then they are
proposals only (see `docs/planning/15_DEPLOYMENT_STRATEGY.md` §8).

## Preconditions

- [ ] Supabase staging project credentials available to the operator.
- [ ] Production project is **not** the target of any drill step.
- [ ] All 15 migrations in `supabase/migrations/` are applied to staging.
- [ ] Synthetic tenant, branch, users, class, and enrollment fixtures exist (no production data).
- [ ] `npm ci && npm run validate` passed on the release commit.

## Procedure

1. **Record the baseline.** Note staging project ref, timestamp, applied migration versions, and
   row counts for `organizations`, `organization_members`, `classes`, `enrollments`,
   `assessment_results`, and `specialist_notes`.
2. **Verify backup configuration.** In the Supabase dashboard, confirm automated backups are on,
   note retention, and confirm whether PITR is available on the plan. Capture a screenshot.
3. **Choose a restore point.** Prefer PITR to a timestamp immediately before a synthetic change;
   otherwise use the most recent automated backup.
4. **Create the scratch target.** Restore into a *new* scratch database/project, never over
   staging or production. Record the scratch project ref.
5. **Replay migrations if the backup predates them.** Apply missing migrations in version order
   with `SUPABASE_DB_URL` pointed at scratch. Record output.
6. **Verify integrity.** Compare row counts from step 1 and assert:
   - tenant-scoped RLS still denies cross-tenant reads;
   - `has_specialist_grant` denies expired and revoked grants;
   - human-reviewed results retain `review_status`;
   - no diagnosis fields exist in specialist tables.
7. **Application smoke.** Point a preview deployment at scratch with placeholder-free env and
   check `/`, `/privacy`, `/terms`, `/products`, sign-in, and `/api/health`.
8. **Measure.** Record actual recovery time from restore start to successful smoke, and the data
   loss window between baseline and restore point. Compare with proposed RPO/RTO.
9. **Tear down.** Destroy the scratch project and confirm no credentials remain in local env.

## Evidence to store

Create `docs/operations/evidence/<date>-restore-drill.md` containing:

- operator name and date;
- project refs (staging, scratch) — never production secrets;
- backup config screenshot reference and chosen restore point;
- baseline vs restored row-count table;
- RLS/specialist/result assertions and their results;
- smoke-check results;
- measured RPO/RTO against the targets;
- deviations, blockers, and sign-off.

## Failure handling

A failed drill is a **release blocker** for ZAWY-054. Record the failure, open a tracking item,
and re-run after remediation. Do not weaken an assertion to obtain a pass.
