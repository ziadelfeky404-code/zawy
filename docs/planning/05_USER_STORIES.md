# 05 — User Stories

Stories are written from the perspective of verified target personas. Acceptance criteria are testable; implementation status is intentionally omitted here and recorded in `01_REPOSITORY_AUDIT.md`.

---

## Epic A — Identity, access, and accessibility foundation

### US-A01 — Sign in securely
**As a** teacher, I want to sign in with my organization account so that I can access only my assigned classes.  
**Acceptance criteria**
- Valid credentials create a session; invalid credentials show a clear localized error.
- Privileged roles require MFA before accessing admin functions.
- Session expiry redirects to sign-in without losing a safe return path.
- Backend rejects requests without a valid session; hiding UI is not the boundary.

### US-A02 — Choose accessibility preferences
**As a** learner with low vision, I want to increase text size and contrast so that lessons are readable.  
**Acceptance criteria**
- Preferences apply across all modules after sign-in.
- Settings persist across devices via the user profile.
- Reduced motion is respected automatically and manually.
- Keyboard-only users can change and save every setting.

### US-A03 — Switch language and direction
**As a** parent, I want to switch between Arabic and English so that I can use the platform comfortably.  
**Acceptance criteria**
- Interface direction changes between RTL and LTR without layout breakage.
- Dates, times, and numbers format according to locale.
- Content falls back to the configured default language when a translation is missing.
- Preference is stored per user with organization default as initial value.

### US-A04 — Join an organization
**As an** organization admin, I want to invite staff so that they work inside my tenant.  
**Acceptance criteria**
- Invite is scoped to tenant and optionally branch.
- Role assignment respects allowed roles and MFA requirements.
- Invitee cannot access tenant data until invitation is accepted.
- Invite, acceptance, and role change are audit events.

---

## Epic B — Teaching and learning

### US-B01 — Create a course
**As a** teacher, I want to create a course with ordered modules so that learners follow a clear path.  
**Acceptance criteria**
- Only teachers/admins with class scope can create the course.
- Course has tenant, title/description, locale, accessibility metadata, and publication state.
- Drafts are not visible to students.
- Creating the course writes an audit event.

### US-B02 — Add an accessible lesson
**As a** teacher, I want to add a lesson with captions and alt text so that all learners can use it.  
**Acceptance criteria**
- Video lessons require captions or transcript before publication.
- Images require meaningful alt text or explicit decorative marking.
- Lesson order can be changed with keyboard controls.
- Publication fails validation if required accessibility metadata is missing.

### US-B03 — Enroll students
**As a** teacher, I want to enroll my class so that students see the right learning path.  
**Acceptance criteria**
- Enrollment is limited to students assigned to the teacher's classes.
- Student sees only enrolled courses.
- Cross-tenant enrollment attempts are denied server-side.

### US-B04 — Submit an assignment
**As a** student, I want to submit my work so that my teacher can review it.  
**Acceptance criteria**
- Submission accepts text and allowed file types.
- File size/type validation occurs before upload and again server-side/storage policy.
- Student can view only their own submissions.
- Teacher sees submissions only for assigned classes.

### US-B05 — Track progress
**As a** learner, I want to see what I completed so that I know my next step.  
**Acceptance criteria**
- Progress updates on lesson completion.
- Module/course completion uses defined rules.
- Progress reflects accessibility accommodations without exposing other learners' data.

---

## Epic C — Assessment

### US-C01 — Build a question bank
**As a** teacher, I want reusable questions so that I can create quizzes quickly.  
**Acceptance criteria**
- Question types include multiple choice, short answer, and true/false in MVP.
- Questions support localized text and accessibility metadata.
- Draft/review/published states are enforced.

### US-C02 — Attempt a quiz
**As a** student, I want to take a quiz with my accommodations so that I am assessed fairly.  
**Acceptance criteria**
- Time extensions and simplified presentation apply from accessibility profile.
- Answers autosave and survive connection loss where feasible.
- Attempt is linked only to the authenticated student.

### US-C03 — Review results
**As a** teacher, I want results marked for human review so that no automated decision is final.  
**Acceptance criteria**
- Every result has a review status.
- AI-generated feedback, if any, cannot set final grade or diagnosis.
- Result changes are audited and visible to authorized user only.

---

## Epic D — Family and communication

### US-D01 — View child progress
**As a** parent managing multiple children, I want a clear overview so that I can support each child.  
**Acceptance criteria**
- Parent sees only linked children.
- Switching children preserves locale/accessibility preferences.
- Teacher contact link opens an authorized conversation.

### US-D02 — Message a teacher
**As a** parent, I want to message my child's teacher so that we can coordinate support.  
**Acceptance criteria**
- Conversation is created only when parent–student–teacher relationship exists.
- Participants see only their conversations.
- New messages generate in-app notification; email is optional.

### US-D03 — Receive announcements
**As a** teacher, I want to announce class updates so that families and students stay informed.  
**Acceptance criteria**
- Audience is limited to the teacher's class.
- Announcement respects locale and accessibility formatting.
- Delivery status is visible to the sender.

---

## Epic E — Specialist and privacy workflows

### US-E01 — Record an educational observation
**As a** specialist, I want to record observations for an authorized student so that teachers and families can coordinate.  
**Acceptance criteria**
- Access requires explicit student authorization with expiry.
- Observation is educational, not a medical diagnosis.
- Entry records author, timestamp, and tenant.

### US-E02 — Manage consent
**As a** parent, I want to grant or withdraw consent so that my child's data is handled appropriately.  
**Acceptance criteria**
- Consent purpose, version, timestamp, and withdrawal are recorded.
- Withdrawal stops future processing where legally/technically possible.
- Support access requires separate time-limited consent.

### US-E03 — Delete or export data
**As an** organization owner, I want to export and delete records so that we meet privacy obligations.  
**Acceptance criteria**
- Export and deletion requests are audited.
- Deletion applies to tenant-scoped data and honors retention rules.
- Legal holds, if any, are visible and controlled by Super Admin.

---

## Epic F — Administration and analytics

### US-F01 — Manage organization settings
**As an** organization admin, I want to configure defaults so that staff and learners start with correct settings.  
**Acceptance criteria**
- Defaults cover locale, timezone, accessibility, and notification preferences.
- User choices override organization defaults.
- Changes are audited.

### US-F02 — View class analytics
**As a** teacher, I want class progress indicators so that I can identify who needs support.  
**Acceptance criteria**
- Data is limited to assigned classes.
- Indicators are explainable, not predictive labels.
- Export requires audit event.

### US-F03 — Manage entitlements
**As a** super admin, I want plans and feature limits so that B2B/B2C subscriptions can be enforced.  
**Acceptance criteria**
- Entitlements are evaluated server-side.
- Downgrade preserves data according to retention policy.
- Billing status changes are audited.

---

## Epic G — Public site and content

### US-G01 — Learn about products
**As a** visitor, I want clear product information so that I can decide whether to contact ZAWY.  
**Acceptance criteria**
- Product pages load from CMS data with published filter.
- Arabic is default; English fallback is defined.
- Accessibility metadata and legal links are present.

### US-G02 — Submit an inquiry
**As a** school coordinator, I want to request a pilot so that my institution can join the program.  
**Acceptance criteria**
- Form validation shows Arabic/English localized errors.
- Abuse controls do not block legitimate users.
- Submission is recorded and visible only to admins.

### US-G03 — Publish accessible content
**As a** content reviewer, I want to approve content only after accessibility checks so that learners receive usable material.  
**Acceptance criteria**
- Publication requires captions/transcripts/alt text where applicable.
- Review history is preserved.
- Localized variants respect fallback rules.

---

## Story-to-requirement trace

| Story IDs | Requirements |
|---|---|
| US-A01/A04 | FR-CORE-001, FR-CORE-004, NFR-SEC-01 |
| US-A02/A03 | FR-ACCESS-001–004, NFR-I18N-01, NFR-A11Y-01 |
| US-B01–B05 | FR-LEARN-001–005 |
| US-C01–C03 | FR-ASSESS-001–004, FR-AI-001/002 |
| US-D01–D03 | FR-CONNECT-001–003 |
| US-E01–E03 | FR-SPEC-001–004, NFR-PRIV-01 |
| US-F01–F03 | FR-CORE-005/006, FR-ANALYTICS-001–003 |
| US-G01–G03 | FR-CONTENT-001–003, current public site requirements |
