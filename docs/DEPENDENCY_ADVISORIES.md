# Dependency advisory review and waiver log (ZAWY-006 / AC-SEC-10)

**Reviewed:** 2026-11-28
**Scope:** `npm audit` on the installed production + development tree, plus `npm ci` reproducibility.
**Policy:** No critical advisories may remain at launch. Any accepted advisory must name the
owner, the concrete exposure, the mitigation, and a review date. A waiver is not a security
claim, and it expires when its review date is reached or when the affected code path changes.

## Result history

| Stage | Critical | High | Moderate | Total | Action |
|---|---:|---:|---:|---:|---|
| Before ZAWY-006 | 0 | 13 | 62 | 75 | Baseline recorded in `docs/planning/10_SECURITY_AND_PRIVACY.md`. |
| Remove unwired Genkit stub and unused deps | 0 | 2 | 4 | 6 | Removed `src/ai/`, `@genkit-ai/google-genai`, `genkit-cli`, `dotenv`, `patch-package`, direct `date-fns`, and the `genkit:*` scripts. AI is gated to ZAWY-046/047 and will be rebuilt with human-approval and no-diagnosis controls when authorised. |
| `npm audit fix` (semver-safe only) | 0 | 1 | 1 | 2 | Fixed `glob`, `minimatch`, `sucrase`, and `sharp`. Did not force a major framework upgrade. |

## Current advisories (accepted, time-boxed)

| Package | Severity | Advisory | Installed path | Fix available |
|---|---|---|---|---|
| `postcss` | High | GHSA-qx2v-qp2m-jg93, GHSA-6g55-p6wh-862q, GHSA-fxqj-rqcc-2cmp, GHSA-r28c-9q8g-f849 | `node_modules/next/node_modules/postcss` | Only via `next@16.4.6` (semver-major) |
| `next` | Moderate | Transitive through the bundled `postcss` above | `node_modules/next` (`15.5.29`) | `next@16.4.6` (semver-major) |

The direct `postcss` devDependency (`^8`) resolves to a non-vulnerable version. The affected
copy is vendored inside Next.js and is used at build time to process first-party CSS; ZAWY does
not accept attacker-supplied CSS or `sourceMappingURL` comments, and CSS is compiled before
deployment rather than on request.

**Waiver rationale:** the only fix is a major Next.js migration. Upgrading the framework is a
deliberate architectural decision with its own regression risk (App Router, middleware, SSR,
cache and build behaviour all change), so it is tracked as a separate decision rather than
applied silently under a dependency cleanup task. Mitigations in place: first-party-only CSS,
build-time compilation, `npm ci` from a committed lockfile, pinned `next@15.5.29`, CI gates
(`npm run validate`), and Vercel-managed runtime patching outside this repository's control.

- **Owner:** Engineering (platform), reported in the launch go/no-go pack.
- **Review by:** 2026-12-15, or earlier if a Next 16 migration ADR is approved.
- **Reject condition:** any user-influenced CSS/source-map input, any critical advisory, or any
  production incident referencing these paths voids the waiver immediately.

## Removed dependencies and why

| Dependency | Reason |
|---|---|
| `@genkit-ai/google-genai`, `genkit-cli` | Only used by the unwired AI stub; AI is gated and must be rebuilt under ZAWY-047 with governance controls. |
| `dotenv` | Only used by the Genkit dev entrypoint. |
| `patch-package` | No `patches/` directory and no `postinstall` script existed. |
| `date-fns` (direct) | No source imports; `react-day-picker` supplies its own copy for the calendar primitive. |
| `src/ai/` | Unwired stub with hardcoded prompt text that bypassed the i18n checker; removed with its scripts and env key. |

## Verification

- `npm ci` must succeed from the committed `package-lock.json`.
- `npm run validate` must pass (migrations, i18n, RTL, secret scan, typecheck, lint, tests, build).
- `npm audit --json` must report zero critical advisories.
- Re-run `npm audit` on every dependency change and update this log before merge.
