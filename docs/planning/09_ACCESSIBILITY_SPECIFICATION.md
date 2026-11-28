# 09 — Accessibility Specification

**Target:** WCAG 2.2 Level AA across all public and authenticated experiences.  
**Current status:** Static evidence shows partial implementation and several concrete AA failures. **No conformance claim is permitted** until automated, manual, and assistive-technology testing passes.

---

## 1. Engineering rule

Accessibility is a cross-cutting requirement of ZAWY ACCESS and every other module. It is not an isolated toolbar. Accessibility preferences live in the user profile and are applied by shared layout/components/services.

---

## 2. User needs

| User group | Barriers addressed | Required platform support |
|---|---|---|
| Blind users | Unlabeled controls, unstable focus, unannounced state | Semantic HTML, ARIA, live regions, screen-reader labels, focus management |
| Low-vision users | Small text, weak contrast, zoom/reflow issues | Text scaling, high contrast, zoom to 400%, non-text contrast, no horizontal scrolling |
| Deaf / hard-of-hearing users | Missing captions/transcripts | Captions, transcripts, visual notifications, no audio-only information |
| Motor disabilities | Keyboard traps, tiny targets, drag-only actions | Full keyboard operation, 24×24 minimum targets, no drag-only flows, 2.2.7 draggable alternatives |
| Cognitive / learning disabilities | Dense UI, vague errors, time pressure | Simplified mode, plain-language errors, consistent navigation, adjustable/no time limits |
| RTL Arabic users | Mixed-direction strings, layout flips | Correct `dir`, `lang`, bidi isolation for email/phone/slug, locale formatting |

---

## 3. Current static audit findings

### 3.1 Implemented / promising

- Global `lang="ar" dir="rtl"` and OpenGraph locale (`src/app/layout.tsx:17,49`).
- Skip link with focus styling (`src/app/layout.tsx:57-59`).
- Many semantic headings and descriptive link text.
- Public forms use associated labels (`ContactForm.tsx:146-192`, `PilotProgram.tsx:104-159`).
- `focus-visible` styles in shared primitives.
- Radix Dialog/Select provide a foundation for keyboard/role behavior.
- Honeypot fields hidden from AT (`ContactForm.tsx:135-137`, `PilotProgram.tsx:94-96`).
- Raster images have `alt` attributes.

### 3.2 Broken / must fix before accessibility gate

| ID | Defect | Evidence | WCAG |
|---|---|---|---|
| A11Y-01 | Contrast failures: primary foreground on primary ≈3.70:1; text-primary ≈3.70/3.84:1; destructive ≈3.61:1; red-600 on red-50 ≈4.41:1 | `globals.css:13-22`; `ContactForm.tsx:140-142` | 1.4.3 |
| A11Y-02 | Skip-link target missing on 404 and admin pages | `not-found.tsx:7`; `admin/layout.tsx:130` | 2.4.1 |
| A11Y-03 | Admin product dialog labels lack `htmlFor`/matching IDs | `admin/products/page.tsx:262-368` | 1.3.1, 3.3.2, 4.1.2 |
| A11Y-04 | No `role="alert"`/`status`, `aria-live`, `aria-invalid`, or `aria-describedby` in used status/error text | `ContactForm.tsx:115-143`; `PilotProgram.tsx:83-102`; `admin/*` | 3.3.1, 3.3.3, 4.1.3 |
| A11Y-05 | Custom mobile menu toggles lack `aria-expanded`/`aria-controls`; active nav lacks `aria-current`; nested link/button markup | `Navbar.tsx:34-46`; `admin/layout.tsx:84-91,108-113` | 4.1.2, 1.3.1 |
| A11Y-06 | No reduced-motion handling despite animations | `tailwind.config.ts:91-100`; `Hero.tsx:29,51` | Supports 2.3.3; product requirement |
| A11Y-07 | Inputs lack `name`/`autoComplete`; phone lacks `type="tel"` | `ContactForm.tsx:147-192`; `PilotProgram.tsx:105-159`; `admin/signin/page.tsx:74-96` | 1.3.5, 3.3.8 |
| A11Y-08 | English fragments have `dir="ltr"` without `lang="en"` | `Products.tsx:15,33,51`; `admin/products/page.tsx:274` | 3.1.2 |
| A11Y-09 | Logo `<object>`/SVG has no accessible name | `Logo.tsx:11-22`; `app/logo.svg` | 1.1.1 |
| A11Y-10 | Hidden 3-second minimum-time bot check can reject fast/autofill/AT submissions | `form-security.ts:41-44` | 2.2.1 |
| A11Y-11 | No caption/transcript infrastructure if media is introduced | No `<track>`/transcript model; `media_assets` unused | 1.2.x |
| A11Y-12 | No automated a11y tests or CI; lint config missing | `package.json:5-13`; no `.github` | Verification gate |

### 3.3 Needs rendered verification

Reflow at 400%, text spacing, focus order, focus not obscured by fixed header, target sizes, non-text contrast, hover/focus content, Radix runtime behavior, translucent text in `PilotProgram.tsx`, dark tokens.

---

## 4. Target accessibility system

### 4.1 Preference model

Stored per user:

```text
font_scale: 100 | 125 | 150 | 200
contrast: normal | high | black_on_white | white_on_black
reduced_motion: boolean
simplified_interface: boolean
focus_indicator: default | strong
captions_preferred: boolean
transcript_preferred: boolean
language: ar | en
direction: rtl | ltr (derived from language, overridable)
```

Organization defaults seed new users but never block user overrides.

### 4.2 Application points

- Root layout applies direction/language/base scale.
- Shared primitives consume CSS variables for scale/contrast/focus.
- Content components require accessibility metadata before publish.
- Assessment engine applies time extensions and simplified presentation.
- Notifications are visual + text; audio is never the sole channel.

### 4.3 Design-token migration

The master brand tokens must be checked for AA before adoption:

| Token | Brand value | Action |
|---|---|---|
| Primary `#2B6B74` | Dark teal | Use for primary surfaces; verify white text ≥4.5:1. |
| Secondary `#255A61` | Darker teal | Use for hover/active; verify contrast. |
| Background `#F8F9FA` | Off-white | Verify foreground contrast. |
| Accent `#FF6B6B` | Coral | Decorative/semantic only; never sole status carrier. |
| Success `#37B24D` | Green | Verify text pairing; pair with icon/text. |

Contrast failures are design defects, not user preferences. Do not solve them by forcing high-contrast mode.

---

## 5. Component requirements

| Component type | Required behavior |
|---|---|
| Buttons/links | Native semantics, descriptive names, 24×24 min target, visible focus, no nested interactive elements |
| Forms | Programmatic labels, `name`, `autoComplete`, field-level errors via `aria-describedby`, `aria-invalid`, summary via `role="alert"` |
| Status messages | `role="status"`/`aria-live="polite"` for success; `role="alert"` for errors |
| Dialogs | Radix dialog with title + description, focus trap, Escape close, focus return |
| Menus | `aria-expanded`, `aria-controls`, Escape close, focus return, no keyboard trap |
| Tables | Caption, scoped headers, keyboard-accessible sorting/filtering, responsive strategy that preserves relationships |
| Media | Captions, transcript, audio description where needed, accessible controls, no autoplay |
| Data visualization | Text alternative and tabular equivalent; never color-only encoding |
| Authentication | `autocomplete="username"`/`current-password`, accessible recovery, MFA alternatives |
| Time limits | Adjustable/extendable; hidden bot timing must not penalize AT users |

---

## 6. Testing scenarios

### 6.1 Automated

- axe-core on public pages, sign-in, admin forms, course/lesson, quiz, parent dashboard.
- Lighthouse accessibility budget in CI.
- Contrast unit tests over design tokens.
- Keyboard snapshot tests for dialogs/menus where feasible.
- i18n lint forbids hardcoded UI strings in components.

### 6.2 Manual keyboard-only

1. Navigate public site using Tab/Shift+Tab, activate skip link, open/close mobile menu with Enter/Escape.
2. Submit contact form using only keyboard; verify error and success announcements.
3. Create a course lesson and publish; verify focus after dialog close.
4. Complete a quiz and review result without mouse.
5. Parent switches between multiple children and sends a message.

### 6.3 Screen readers

| Scenario | Expected result |
|---|---|
| NVDA + Chrome / Firefox: read homepage, product page, contact errors | Landmarks and headings announced; errors associated with fields; logo link has a name. |
| JAWS + Chrome: admin product dialog | Dialog title/description announced; focus trapped and returned; fields announce labels. |
| VoiceOver + Safari: RTL Arabic page and LTR email fragments | Correct language/direction switching; no garbled order. |
| TalkBack mobile: student lesson and quiz | Controls have names/roles; status changes announced; targets reachable. |

### 6.4 Low vision / motor / cognitive

- 400% zoom with no loss of content/function.
- Windows high contrast / forced-colors mode.
- Text spacing overrides.
- 200% text scaling from user preference.
- Reduced motion enabled: no fade/slide/spin beyond essential feedback.
- Simplified interface: navigation reduced, labels explicit, no time pressure.

### 6.5 Deaf / hard-of-hearing

- Video lesson with captions and transcript.
- Notification delivered visually when audio cues exist.
- Live session future requirement: captions and transcript before release.

---

## 7. Release gate

Accessibility gate passes only when:

1. All `A11Y-01`–`A11Y-12` defects are closed or formally waived with owner/date.
2. Automated axe checks have zero critical/serious violations on core flows.
3. Manual keyboard + screen-reader scenarios are executed and evidence stored.
4. Token contrast tests pass for normal and large text.
5. Captions/transcripts exist for every shipped video.
6. Accessibility preference changes are verified to affect all modules.
7. A written ACR/VPAT is prepared before institutional procurement, not claimed before testing.
