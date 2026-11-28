# 11 — UI/UX Specification

**Goal:** Evolve the existing ZAWY website into a premium, accessible SaaS ecosystem **without losing its identity**: Arabic-first, teal, IBM Plex Sans Arabic/Inter, rounded cards, generous whitespace, soft shadows, calm motion.

This document specifies design direction and reusable patterns. It does not implement code.

---

## 1. Brand source of truth and reconciliation

### 1.1 Master directive tokens

| Role | Value | Use |
|---|---|---|
| Primary | `#2B6B74` | Primary surfaces, links, active states |
| Secondary | `#255A61` | Hover/pressed, secondary emphasis |
| Background | `#F8F9FA` | Page canvas |
| Accent | `#FF6B6B` | Decorative accent, never sole status carrier |
| Success | `#37B24D` | Positive status with text/icon companion |

Typography: **IBM Plex Sans Arabic** for Arabic, **Inter** for English/numerals.

### 1.2 Current implementation tokens

`src/app/globals.css:6-48` uses HSL teal/mint tokens (`--primary: 184 37% 42%`, `--secondary/--accent: 162 33% 65%`, `--background: 180 20% 98%`). `docs/blueprint.md:14-17` uses older hex values (`#448D92`, `#8BC3B2`, Inter-only font guidance).

### 1.3 Decision

- Treat the **master directive as canonical** for target brand colors.
- Preserve the visual identity: teal family, calm SaaS feel, Arabic-first typography, rounded cards.
- Migrate via tokens, not component-by-component hardcoded colors.
- Validate every token pair against WCAG 2.2 AA before adoption. Contrast failures are fixed in the palette, not delegated to user settings.
- IBM Plex Sans Arabic remains the Arabic face; Inter handles English/numerals. This preserves the live identity and satisfies the brand requirement.

---

## 2. Information architecture

```mermaid
flowchart LR
  Public[Public marketing site] --> Core[ZAWY CORE]
  Core --> Learn[ZAWY LEARN]
  Core --> Access[ZAWY ACCESS]
  Core --> Assess[ZAWY ASSESS]
  Core --> Connect[ZAWY CONNECT]
  Core --> Analytics[ZAWY ANALYTICS]
  Core --> Content[ZAWY CONTENT]
  Public --> Legal[Privacy / Terms]
  Legal --> Public
```

Public site stays as the acquisition surface; authenticated product lives behind role-aware dashboards.

---

## 3. Design principles

1. **Accessibility before decoration** — every component meets keyboard, focus, contrast, and announcement rules.
2. **One shared language** — tokens and primitives, not per-page colors.
3. **RTL/LTR symmetry** — logical properties (`ms/me/ps/pe`) from the start.
4. **Clear hierarchy** — one primary action per view, generous whitespace, restrained elevation.
5. **Status is never color-only** — always icon + text.
6. **Progressive disclosure** — complex admin tables use filters/details rather than dense walls.
7. **Familiar reuse** — reuse the current card/nav/footer patterns rather than inventing a new look.

---

## 4. Design tokens target

### 4.1 Semantic tokens

```text
color-background / color-surface / color-surface-muted
color-foreground / color-muted / color-on-primary
color-primary / color-primary-hover / color-primary-active
color-secondary / color-accent
color-success / color-warning / color-danger / color-info
color-border / color-input / color-focus-ring
radius-card / radius-control
shadow-card / shadow-popover
space-1..space-12
font-scale-100/125/150/200
motion-duration-fast/normal
```

### 4.2 Accessibility constraints

- Normal text ≥ 4.5:1; large text/UI boundaries ≥ 3:1.
- Focus ring visible on all backgrounds; enhanced focus preference available.
- High contrast and forced-colors modes tested.
- Reduced motion disables fades/slides/spinners where non-essential.
- Text scaling to 200% without clipping; zoom 400% without horizontal scrolling.

Current known failures (`globals.css:13-22`, `ContactForm.tsx:140-142`) must be closed before token adoption.

---

## 5. Typography

| Context | Arabic | English/numerals | Weight |
|---|---|---|---|
| Display/H1 | IBM Plex Sans Arabic | Inter | 600–700 |
| H2/H3 | IBM Plex Sans Arabic | Inter | 600 |
| Body | IBM Plex Sans Arabic | Inter | 400 |
| Caption/meta | IBM Plex Sans Arabic | Inter | 400/500 |
| Code/data | — | system monospace | 400 |

Rules:

- Use `next/font` to self-host/preload.
- Set `lang` on English fragments (`lang="en" dir="ltr"`).
- Avoid mixing physical margins with RTL assumptions; use logical utilities.
- line-height ≥1.5 for body; measure for long Arabic paragraphs.

---

## 6. Shared component patterns

Reuse existing primitives first (`Button`, `Card`, `Input`, `Textarea`, `Badge`, `Table`, `Dialog`, `Select`), then extend only where needed.

| Pattern | Rules |
|---|---|
| Buttons | One primary per view; `Button asChild` for links; never nest `<button>` in `<a>`; min target 24×24. |
| Cards | Rounded, soft shadow, consistent padding; `CardTitle` must render a heading element. |
| Forms | Visible labels, `aria-describedby`, `aria-invalid`, field errors + summary, autocomplete tokens. |
| Tables | Caption, `scope="col"`, keyboard sorting, responsive card fallback for small screens. |
| Dialogs | Title + description, focus trap/return, Escape, accessible close name. |
| Menus | `aria-expanded`/`aria-controls`, Escape, focus return; use Radix where possible. |
| Toasts/status | Reuse the existing toast system instead of inline divs; `role="status"`/`alert`. |
| Empty/loading/error | Dedicated `loading.tsx`, `error.tsx`, empty states with next action. |
| Icons | Lucide line style; always paired with text or accessible name; no icon-only meaning. |

---

## 7. Dashboard direction by role

Do not build one generic dashboard. Each role gets a task-focused home.

### 7.1 Student
- Next lesson, current course, progress ring/text, accessibility shortcut (non-isolated; opens preferences).
- Upcoming assignments and quiz attempts.
- Plain-language wrong-answer feedback with retry.

### 7.2 Teacher
- Classes overview, assignments needing review, upcoming quizzes.
- Class progress table with filters, not predictive labels.
- Quick create: course/lesson/announcement.

### 7.3 Parent / Guardian
- Child switcher with clear selected state.
- Progress summaries, recent messages, consent status.
- No access to other children or unrelated classes.

### 7.4 Specialist
- Authorized student list, goals/observations, intervention records.
- Clearly labeled “educational documentation; not a medical diagnosis.”
- Time-bound access notice.

### 7.5 Organization Admin
- Organization overview, branches, staff, seats/limits, reports.
- Settings with saved-state feedback and audit note.
- Tenant switcher only if user is authorized for multiple tenants.

### 7.6 Super Admin
- Platform health, tenants, entitlements, security/audit.
- Step-up authentication for privileged actions.
- No casual view of child PII; access requires audited reason.

---

## 8. Public site evolution

Keep current IA but complete it:

- Hero, About, Why Us, Who We Serve, Products, Vision, Pilot, Contact, Footer.
- Add separate `/products` listing with status filters and full product pages.
- Add FAQ section from CMS with structured data.
- Add real localized imagery/illustrations replacing `placehold.co`.
- Add `sitemap.xml`, `robots.txt`, per-product OG image.
- Wire `site_settings` admin edits or remove the editor; current no-effect state is broken.
- Convert form components to a shared accessible form pattern.

---

## 9. Motion and feedback

- Keep `animate-fade-in` but wrap with `motion-reduce:animate-none` and global `prefers-reduced-motion`.
- Stagger card entrances with small delays; never block interaction.
- Loading spinners only where essential; announce long operations via live region.
- Success/error messages persistent enough to read, not auto-dismissed for errors.

---

## 10. Localization visual rules

- Arabic default; English a complete peer.
- Direction derived from locale; allow explicit override for mixed content.
- Use bidi isolation for emails, phones, slugs, codes (`dir="ltr" lang="en"` where appropriate).
- Dates: verify `ar-SA` output; use Intl with explicit calendar choice where needed.
- Currency and timezone from user/org preferences.
- Layout mirror testing required for every new component.

---

## 11. Current UI defects to close

| Defect | Evidence |
|---|---|
| Skip target missing on 404/admin | `not-found.tsx:7`, `admin/layout.tsx:130` |
| Nested link/button | `Navbar.tsx:34-36`, `not-found.tsx:14-19` |
| Admin dialog labels not associated | `admin/products/page.tsx:262-368` |
| CardTitle not a heading | `ui/card.tsx:32-44` |
| Admin palette inconsistent with public teal | `admin/*` Tailwind palette colors |
| `site_settings` editor has no public effect | `admin/settings/page.tsx` vs unused `website-data.ts:30-42` |
| Placeholder hero image runtime dependency | `Hero.tsx:54` |
| No reduced motion | `tailwind.config.ts:91-100` |
| Dark tokens without toggle | `globals.css:28-48` |
| English strings in shared primitives | `dialog.tsx:49`, `carousel.tsx:220,249`, `sidebar.tsx:282` |

---

## 12. Deliverables per design phase

1. Token JSON/CSS variable set with AA evidence.
2. Component inventory mapping existing → reused → extended → new.
3. Arabic/English wireframes for six role dashboards.
4. Motion/reduced-motion specification.
5. Empty/loading/error state library.
6. Responsive behavior matrix (360px, 768px, 1440px).
7. Design QA checklist linked to `09_ACCESSIBILITY_SPECIFICATION.md`.
