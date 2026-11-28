/**
 * ZAWY-010 — Typed database contract.
 *
 * Interim hand-maintained mirror of the SQL migrations, written in the shape
 * Supabase's type generator emits. Once dashboard/DB access is available it
 * must be replaced by `supabase gen types typescript` output. Until then this
 * file is the single source of truth for TypeScript database shapes; the old
 * flat interfaces in src/types/supabase.ts are deprecated.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Definition<
  Row extends Record<string, unknown>,
  Insert extends Record<string, unknown>,
  Update extends Record<string, unknown>,
> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type RequiredFields<Row, Keys extends keyof Row> = Partial<Row> & Pick<Row, Keys>;

type AdvisoryStatus = 'concept' | 'prototype' | 'pilot' | 'coming_soon' | 'published';
type MessageStatus = 'new' | 'read' | 'archived';
type PilotStatus = 'new' | 'contacted' | 'approved' | 'rejected' | 'completed';
type Locale = 'ar' | 'en';

type CmsBase = {
  id: string;
  is_published: boolean | null;
  display_order: number | null;
  created_at: string;
  updated_at: string;
};

type SiteSettingRow = {
  id: string;
  key: string;
  value: string | null;
  description: string | null;
  is_public: boolean;
  created_at: string;
  updated_at: string;
};

type HomepageSectionRow = CmsBase & {
  section_key: string;
  title: string | null;
  subtitle: string | null;
  content: Json | null;
};

type ProductRow = CmsBase & {
  title: string;
  slug: string;
  short_description: string | null;
  description: string | null;
  image_url: string | null;
  icon_name: string | null;
  details: Json | null;
  note: string | null;
  status: AdvisoryStatus | null;
  cta_text: string | null;
  cta_link: string | null;
};

type VisionMissionRow = CmsBase & {
  type: 'vision' | 'mission' | 'values' | null;
  title: string;
  content: string;
};

type IconItemRow = CmsBase & {
  title: string;
  description: string;
  icon_name: string | null;
};

type PilotProgramRow = {
  id: string;
  title: string | null;
  subtitle: string | null;
  description: string | null;
  cta_text: string | null;
  cta_link: string | null;
  is_published: boolean | null;
  created_at: string;
  updated_at: string;
};

type ContactInfoRow = CmsBase & {
  type: string;
  value: string;
  label: string | null;
};

type ContactMessageRow = {
  id: string;
  full_name: string;
  email: string;
  inquiry_type: string | null;
  message: string;
  status: MessageStatus | null;
  tenant_id: string | null;
  consent_ref: string | null;
  ip_hash: string | null;
  retention_until: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

type PilotRequestRow = {
  id: string;
  organization_name: string;
  contact_person: string;
  email: string;
  phone: string | null;
  description: string | null;
  status: PilotStatus | null;
  notes: string | null;
  tenant_id: string | null;
  consent_ref: string | null;
  ip_hash: string | null;
  retention_until: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
};

type MediaAssetRow = {
  id: string;
  file_name: string;
  file_path: string;
  file_type: string | null;
  file_size: number | null;
  mime_type: string | null;
  alt_text: string | null;
  caption: string | null;
  is_public: boolean | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type AdminProfileRow = {
  id: string;
  full_name: string | null;
  role: 'admin' | 'super_admin';
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
};

type OrganizationRow = {
  id: string;
  name: string;
  slug: string;
  locale_default: Locale;
  timezone_default: string;
  status: 'active' | 'suspended' | 'archived';
  created_at: string;
  updated_at: string;
};

type BranchRow = {
  id: string;
  tenant_id: string;
  name: string;
  code: string;
  address_ref: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type UserProfileRow = {
  user_id: string;
  tenant_id: string | null;
  full_name: string | null;
  avatar_url: string | null;
  locale: Locale;
  timezone: string;
  status: 'active' | 'suspended';
  created_at: string;
  updated_at: string;
};

type RoleRow = {
  id: string;
  code: string;
  scope: 'platform' | 'tenant';
  name: string;
  is_system: boolean;
};

type PermissionRow = {
  id: string;
  code: string;
  module: string;
  description: string | null;
};

type RolePermissionRow = { role_id: string; permission_id: string };

type OrganizationMemberRow = {
  id: string;
  tenant_id: string;
  user_id: string;
  role_id: string;
  branch_ids: string[];
  status: 'invited' | 'active' | 'suspended';
  invited_by: string | null;
  accepted_at: string | null;
  created_at: string;
  updated_at: string;
};

type SupportGrantRow = {
  id: string;
  tenant_id: string;
  actor_user_id: string;
  support_user_id: string;
  purpose: string;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
};

type AccessibilityProfileRow = {
  id: string;
  tenant_id: string | null;
  user_id: string | null;
  name: string;
  settings: Json;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

type FeatureFlagRow = {
  id: string;
  key: string;
  description: string | null;
  default_value: boolean;
  scope: Json;
  created_at: string;
  updated_at: string;
};

type AuditLogRow = {
  id: string;
  tenant_id: string | null;
  actor_user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  outcome: 'success' | 'denied' | 'error';
  request_id: string | null;
  metadata: Json;
  created_at: string;
};

type PlatformSettingRow = {
  id: string;
  key: string;
  value: Json;
  is_public: boolean;
  updated_at: string;
};

type RateLimitCounterRow = {
  key: string;
  count: number;
  window_start: string;
  expires_at: string;
};

type ContentStatus = 'draft' | 'published' | 'archived';

type CourseRow = {
  id: string;
  tenant_id: string;
  branch_id: string | null;
  title: string;
  slug: string;
  description: string | null;
  locale: Locale;
  status: ContentStatus;
  owner_user_id: string | null;
  created_at: string;
  updated_at: string;
};

type CourseLocalizationRow = {
  course_id: string;
  locale: Locale;
  title: string;
  description: string | null;
  updated_at: string;
};

type ModuleRow = {
  id: string;
  tenant_id: string;
  course_id: string;
  title: string;
  description: string | null;
  position: number;
  status: ContentStatus;
  created_at: string;
  updated_at: string;
};

type LessonRow = {
  id: string;
  tenant_id: string;
  module_id: string;
  title: string;
  content_ref: string | null;
  media_ref: string | null;
  position: number;
  duration_minutes: number | null;
  accessibility_metadata: Json;
  status: ContentStatus;
  created_at: string;
  updated_at: string;
};

type ContentAssetRow = {
  id: string;
  tenant_id: string;
  lesson_id: string | null;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size: number;
  alt_text: string | null;
  caption: string | null;
  captions_ref: string | null;
  transcript_ref: string | null;
  accessibility_metadata: Json;
  scan_status: 'queued' | 'clean' | 'flagged' | 'failed';
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
};

type ContentScanQueueRow = {
  id: string;
  asset_id: string;
  tenant_id: string;
  status: 'queued' | 'scanning' | 'clean' | 'flagged' | 'failed';
  attempts: number;
  last_error: string | null;
  queued_at: string;
  completed_at: string | null;
};

type ClassRow = {
  id: string;
  tenant_id: string;
  branch_id: string | null;
  teacher_id: string;
  name: string;
  code: string;
  description: string | null;
  status: 'active' | 'archived';
  created_at: string;
  updated_at: string;
};

type EnrollmentStatus = 'active' | 'completed' | 'cancelled';

type EnrollmentRow = {
  id: string;
  tenant_id: string;
  course_id: string;
  student_id: string;
  class_id: string | null;
  status: EnrollmentStatus;
  enrolled_at: string;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

type AssignmentRow = {
  id: string;
  tenant_id: string;
  course_id: string | null;
  lesson_id: string | null;
  class_id: string | null;
  title: string;
  instructions: string | null;
  due_at: string | null;
  status: ContentStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type SubmissionStatus = 'draft' | 'submitted' | 'reviewed' | 'returned';

type SubmissionRow = {
  id: string;
  tenant_id: string;
  assignment_id: string;
  student_id: string;
  class_id: string | null;
  text_answer: string | null;
  storage_path: string | null;
  mime_type: string | null;
  file_size: number | null;
  status: SubmissionStatus;
  submitted_at: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  feedback: string | null;
  score: number | null;
  created_at: string;
  updated_at: string;
};

type ProgressStatus = 'in_progress' | 'completed';

type ProgressRow = {
  id: string;
  tenant_id: string;
  student_id: string;
  lesson_id: string;
  module_id: string;
  course_id: string;
  status: ProgressStatus;
  completed_at: string | null;
  time_spent_seconds: number;
  last_position_seconds: number | null;
  metadata: Json;
  created_at: string;
  updated_at: string;
};

type QuestionType = 'multiple_choice' | 'multi_select' | 'true_false' | 'short_answer';
type ReviewStatus = 'pending' | 'reviewed' | 'returned';

type QuestionBankRow = {
  id: string;
  tenant_id: string;
  course_id: string | null;
  class_id: string | null;
  title: string;
  description: string | null;
  status: ContentStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type QuestionRow = {
  id: string;
  tenant_id: string;
  bank_id: string;
  question_type: QuestionType;
  prompt: string;
  options: Json;
  position: number;
  points: number;
  status: ContentStatus;
  accessibility_metadata: Json;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type QuestionAnswerRow = {
  question_id: string;
  tenant_id: string;
  correct_options: Json;
  expected_text: string | null;
  explanation: string | null;
  created_at: string;
  updated_at: string;
};

type AssessmentRow = {
  id: string;
  tenant_id: string;
  bank_id: string | null;
  course_id: string | null;
  class_id: string | null;
  title: string;
  instructions: string | null;
  status: ContentStatus;
  time_limit_seconds: number | null;
  max_attempts: number;
  due_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type AssessmentQuestionRow = {
  assessment_id: string;
  question_id: string;
  position: number;
};

type AssessmentAccommodationRow = {
  id: string;
  tenant_id: string;
  assessment_id: string;
  student_id: string;
  extra_time_seconds: number;
  allowed_attempts: number | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type AssessmentAttemptRow = {
  id: string;
  tenant_id: string;
  assessment_id: string;
  student_id: string;
  accommodation_id: string | null;
  attempt_number: number;
  status: 'draft' | 'submitted';
  started_at: string;
  submitted_at: string | null;
  provisional_score: number | null;
  max_score: number | null;
  created_at: string;
  updated_at: string;
};

type AssessmentAnswerRow = {
  id: string;
  tenant_id: string;
  attempt_id: string;
  question_id: string;
  selected_options: Json;
  text_answer: string | null;
  created_at: string;
  updated_at: string;
};

type AssessmentResultRow = {
  id: string;
  tenant_id: string;
  attempt_id: string;
  provisional_score: number | null;
  final_score: number | null;
  review_status: ReviewStatus;
  reviewer_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

type ConversationRow = {
  id: string;
  tenant_id: string;
  student_id: string | null;
  class_id: string | null;
  topic: string;
  conversation_type: 'parent_teacher' | 'specialist' | 'class';
  status: 'open' | 'archived';
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

type ConversationParticipantRow = {
  conversation_id: string;
  user_id: string;
  tenant_id: string;
  participant_role: 'parent' | 'student' | 'teacher' | 'specialist' | 'admin';
  can_write: boolean;
  last_read_at: string | null;
  created_at: string;
};

type MessageRow = {
  id: string;
  tenant_id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  edited_at: string | null;
};

type NotificationRow = {
  id: string;
  tenant_id: string | null;
  user_id: string;
  notification_type: 'announcement' | 'message' | 'system';
  title: string;
  body: string;
  data: Json;
  read_at: string | null;
  created_at: string;
};

type AnnouncementRow = {
  id: string;
  tenant_id: string;
  author_id: string;
  title: string;
  body: string;
  audience_type: 'tenant' | 'class' | 'course' | 'users';
  audience_id: string | null;
  status: 'draft' | 'published';
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

type AnnouncementTargetRow = {
  announcement_id: string;
  user_id: string;
  tenant_id: string;
  created_at: string;
};

type NotificationDeliveryRow = {
  id: string;
  tenant_id: string | null;
  notification_id: string | null;
  user_id: string;
  channel: 'in_app' | 'email';
  status: 'delivered' | 'skipped' | 'failed';
  provider: string | null;
  created_at: string;
};

type SpecialistGrantRow = {
  id: string;
  tenant_id: string;
  student_id: string;
  specialist_id: string;
  granted_by: string | null;
  status: 'active' | 'revoked';
  can_view_profile: boolean;
  can_write_notes: boolean;
  can_write_goals: boolean;
  created_at: string;
  expires_at: string;
};

type LearningGoalRow = {
  id: string;
  tenant_id: string;
  student_id: string;
  grant_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  status: 'active' | 'achieved' | 'closed';
  created_by: string;
  created_at: string;
  updated_at: string;
};

type GoalProgressRow = {
  id: string;
  tenant_id: string;
  goal_id: string;
  recorded_by: string;
  status: 'on_track' | 'at_risk' | 'achieved';
  percent: number;
  note: string | null;
  created_at: string;
};

type SpecialistNoteRow = {
  id: string;
  tenant_id: string;
  student_id: string;
  grant_id: string;
  observation: string;
  created_by: string;
  created_at: string;
  updated_at: string;
};

type InterventionRow = {
  id: string;
  tenant_id: string;
  student_id: string;
  grant_id: string;
  intervention_type: 'instructional' | 'accessibility' | 'behavioral_support' | 'family_support';
  description: string;
  status: 'planned' | 'active' | 'completed' | 'stopped';
  start_date: string | null;
  end_date: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
};

type ReportExportRow = {
  id: string;
  tenant_id: string;
  requested_by: string;
  scope_type: 'student' | 'class' | 'organization';
  scope_id: string | null;
  branch_id: string | null;
  status: 'pending' | 'ready' | 'failed';
  row_count: number;
  created_at: string;
};

type StudentProfileRow = {
  id: string;
  tenant_id: string;
  student_id: string;
  grade_level: string | null;
  locale: 'ar' | 'en';
  timezone: string;
  educational_context: string | null;
  status: 'active' | 'archived';
  created_at: string;
  updated_at: string;
};

type GuardianRow = {
  id: string;
  tenant_id: string;
  user_id: string;
  relationship: 'parent' | 'legal_guardian' | 'caregiver';
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

type StudentGuardianRow = {
  student_id: string;
  guardian_id: string;
  tenant_id: string;
  can_view_progress: boolean;
  can_view_consent: boolean;
  can_message: boolean;
  created_at: string;
};

type ConsentRecordRow = {
  id: string;
  tenant_id: string;
  student_id: string;
  guardian_id: string | null;
  purpose: string;
  purpose_version: string;
  status: 'pending' | 'granted' | 'withdrawn';
  granted_at: string | null;
  withdrawn_at: string | null;
  recorded_by: string | null;
  created_at: string;
  updated_at: string;
};

type PrivacyRequestRow = {
  id: string;
  tenant_id: string | null;
  subject_user_id: string;
  request_type: 'export' | 'deletion';
  status: 'pending' | 'in_review' | 'completed' | 'rejected';
  requested_by: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

export interface Database {
  public: {
    Tables: {
      site_settings: Definition<
        SiteSettingRow,
        RequiredFields<SiteSettingRow, 'key'>,
        Partial<SiteSettingRow>
      >;
      homepage_sections: Definition<
        HomepageSectionRow,
        RequiredFields<HomepageSectionRow, 'section_key'>,
        Partial<HomepageSectionRow>
      >;
      products: Definition<
        ProductRow,
        RequiredFields<ProductRow, 'title' | 'slug'>,
        Partial<ProductRow>
      >;
      vision_mission: Definition<
        VisionMissionRow,
        RequiredFields<VisionMissionRow, 'title' | 'content'>,
        Partial<VisionMissionRow>
      >;
      why_us_items: Definition<
        IconItemRow,
        RequiredFields<IconItemRow, 'title' | 'description'>,
        Partial<IconItemRow>
      >;
      who_we_serve: Definition<
        IconItemRow,
        RequiredFields<IconItemRow, 'title' | 'description'>,
        Partial<IconItemRow>
      >;
      pilot_program: Definition<
        PilotProgramRow,
        Partial<PilotProgramRow>,
        Partial<PilotProgramRow>
      >;
      contact_info: Definition<
        ContactInfoRow,
        RequiredFields<ContactInfoRow, 'type' | 'value'>,
        Partial<ContactInfoRow>
      >;
      contact_messages: Definition<
        ContactMessageRow,
        RequiredFields<ContactMessageRow, 'full_name' | 'email' | 'message'>,
        Partial<ContactMessageRow>
      >;
      pilot_requests: Definition<
        PilotRequestRow,
        RequiredFields<PilotRequestRow, 'organization_name' | 'contact_person' | 'email'>,
        Partial<PilotRequestRow>
      >;
      media_assets: Definition<
        MediaAssetRow,
        RequiredFields<MediaAssetRow, 'file_name' | 'file_path'>,
        Partial<MediaAssetRow>
      >;
      admin_profiles: Definition<
        AdminProfileRow,
        RequiredFields<AdminProfileRow, 'id'>,
        Partial<AdminProfileRow>
      >;
      organizations: Definition<
        OrganizationRow,
        RequiredFields<OrganizationRow, 'name' | 'slug'>,
        Partial<OrganizationRow>
      >;
      branches: Definition<
        BranchRow,
        RequiredFields<BranchRow, 'tenant_id' | 'name' | 'code'>,
        Partial<BranchRow>
      >;
      user_profiles: Definition<
        UserProfileRow,
        RequiredFields<UserProfileRow, 'user_id'>,
        Partial<UserProfileRow>
      >;
      roles: Definition<
        RoleRow,
        RequiredFields<RoleRow, 'code' | 'scope' | 'name'>,
        Partial<RoleRow>
      >;
      permissions: Definition<
        PermissionRow,
        RequiredFields<PermissionRow, 'code' | 'module'>,
        Partial<PermissionRow>
      >;
      role_permissions: Definition<
        RolePermissionRow,
        RolePermissionRow,
        Partial<RolePermissionRow>
      >;
      organization_members: Definition<
        OrganizationMemberRow,
        RequiredFields<OrganizationMemberRow, 'tenant_id' | 'user_id' | 'role_id'>,
        Partial<OrganizationMemberRow>
      >;
      support_grants: Definition<
        SupportGrantRow,
        RequiredFields<
          SupportGrantRow,
          'tenant_id' | 'actor_user_id' | 'support_user_id' | 'purpose' | 'expires_at'
        >,
        Partial<SupportGrantRow>
      >;
      accessibility_profiles: Definition<
        AccessibilityProfileRow,
        RequiredFields<AccessibilityProfileRow, 'name'>,
        Partial<AccessibilityProfileRow>
      >;
      feature_flags: Definition<
        FeatureFlagRow,
        RequiredFields<FeatureFlagRow, 'key'>,
        Partial<FeatureFlagRow>
      >;
      audit_logs: Definition<
        AuditLogRow,
        RequiredFields<AuditLogRow, 'action' | 'resource_type' | 'outcome'>,
        Partial<AuditLogRow>
      >;
      platform_settings: Definition<
        PlatformSettingRow,
        RequiredFields<PlatformSettingRow, 'key'>,
        Partial<PlatformSettingRow>
      >;
      rate_limit_counters: Definition<
        RateLimitCounterRow,
        RequiredFields<RateLimitCounterRow, 'key' | 'expires_at'>,
        Partial<RateLimitCounterRow>
      >;
      courses: Definition<
        CourseRow,
        RequiredFields<CourseRow, 'tenant_id' | 'title' | 'slug'>,
        Partial<CourseRow>
      >;
      course_localizations: Definition<
        CourseLocalizationRow,
        RequiredFields<CourseLocalizationRow, 'course_id' | 'locale' | 'title'>,
        Partial<CourseLocalizationRow>
      >;
      modules: Definition<
        ModuleRow,
        RequiredFields<ModuleRow, 'tenant_id' | 'course_id' | 'title' | 'position'>,
        Partial<ModuleRow>
      >;
      lessons: Definition<
        LessonRow,
        RequiredFields<LessonRow, 'tenant_id' | 'module_id' | 'title' | 'position'>,
        Partial<LessonRow>
      >;
      content_assets: Definition<
        ContentAssetRow,
        RequiredFields<
          ContentAssetRow,
          'tenant_id' | 'file_name' | 'storage_path' | 'mime_type' | 'file_size'
        >,
        Partial<ContentAssetRow>
      >;
      content_scan_queue: Definition<
        ContentScanQueueRow,
        RequiredFields<ContentScanQueueRow, 'asset_id' | 'tenant_id'>,
        Partial<ContentScanQueueRow>
      >;
      classes: Definition<
        ClassRow,
        RequiredFields<ClassRow, 'tenant_id' | 'teacher_id' | 'name' | 'code'>,
        Partial<ClassRow>
      >;
      enrollments: Definition<
        EnrollmentRow,
        RequiredFields<EnrollmentRow, 'tenant_id' | 'course_id' | 'student_id'>,
        Partial<EnrollmentRow>
      >;
      assignments: Definition<
        AssignmentRow,
        RequiredFields<AssignmentRow, 'tenant_id' | 'title'>,
        Partial<AssignmentRow>
      >;
      submissions: Definition<
        SubmissionRow,
        RequiredFields<SubmissionRow, 'tenant_id' | 'assignment_id' | 'student_id'>,
        Partial<SubmissionRow>
      >;
      progress_records: Definition<
        ProgressRow,
        RequiredFields<
          ProgressRow,
          'tenant_id' | 'student_id' | 'lesson_id' | 'module_id' | 'course_id'
        >,
        Partial<ProgressRow>
      >;
      question_banks: Definition<
        QuestionBankRow,
        RequiredFields<QuestionBankRow, 'tenant_id' | 'title'>,
        Partial<QuestionBankRow>
      >;
      questions: Definition<
        QuestionRow,
        RequiredFields<
          QuestionRow,
          'tenant_id' | 'bank_id' | 'question_type' | 'prompt' | 'position'
        >,
        Partial<QuestionRow>
      >;
      question_answers: Definition<
        QuestionAnswerRow,
        RequiredFields<QuestionAnswerRow, 'question_id' | 'tenant_id'>,
        Partial<QuestionAnswerRow>
      >;
      assessments: Definition<
        AssessmentRow,
        RequiredFields<AssessmentRow, 'tenant_id' | 'title'>,
        Partial<AssessmentRow>
      >;
      assessment_questions: Definition<
        AssessmentQuestionRow,
        RequiredFields<AssessmentQuestionRow, 'assessment_id' | 'question_id'>,
        Partial<AssessmentQuestionRow>
      >;
      assessment_accommodations: Definition<
        AssessmentAccommodationRow,
        RequiredFields<AssessmentAccommodationRow, 'tenant_id' | 'assessment_id' | 'student_id'>,
        Partial<AssessmentAccommodationRow>
      >;
      assessment_attempts: Definition<
        AssessmentAttemptRow,
        RequiredFields<AssessmentAttemptRow, 'tenant_id' | 'assessment_id' | 'student_id'>,
        Partial<AssessmentAttemptRow>
      >;
      assessment_answers: Definition<
        AssessmentAnswerRow,
        RequiredFields<AssessmentAnswerRow, 'tenant_id' | 'attempt_id' | 'question_id'>,
        Partial<AssessmentAnswerRow>
      >;
      assessment_results: Definition<
        AssessmentResultRow,
        RequiredFields<AssessmentResultRow, 'tenant_id' | 'attempt_id'>,
        Partial<AssessmentResultRow>
      >;
      conversations: Definition<
        ConversationRow,
        RequiredFields<ConversationRow, 'tenant_id' | 'topic'>,
        Partial<ConversationRow>
      >;
      conversation_participants: Definition<
        ConversationParticipantRow,
        RequiredFields<
          ConversationParticipantRow,
          'conversation_id' | 'user_id' | 'tenant_id' | 'participant_role'
        >,
        Partial<ConversationParticipantRow>
      >;
      messages: Definition<
        MessageRow,
        RequiredFields<MessageRow, 'tenant_id' | 'conversation_id' | 'sender_id' | 'body'>,
        Partial<MessageRow>
      >;
      notifications: Definition<
        NotificationRow,
        RequiredFields<NotificationRow, 'user_id' | 'notification_type' | 'title' | 'body'>,
        Partial<NotificationRow>
      >;
      announcements: Definition<
        AnnouncementRow,
        RequiredFields<
          AnnouncementRow,
          'tenant_id' | 'author_id' | 'title' | 'body' | 'audience_type'
        >,
        Partial<AnnouncementRow>
      >;
      announcement_targets: Definition<
        AnnouncementTargetRow,
        RequiredFields<AnnouncementTargetRow, 'announcement_id' | 'user_id' | 'tenant_id'>,
        Partial<AnnouncementTargetRow>
      >;
      notification_deliveries: Definition<
        NotificationDeliveryRow,
        RequiredFields<NotificationDeliveryRow, 'user_id' | 'channel' | 'status'>,
        Partial<NotificationDeliveryRow>
      >;
      student_profiles: Definition<
        StudentProfileRow,
        RequiredFields<StudentProfileRow, 'tenant_id' | 'student_id'>,
        Partial<StudentProfileRow>
      >;
      guardians: Definition<
        GuardianRow,
        RequiredFields<GuardianRow, 'tenant_id' | 'user_id' | 'relationship'>,
        Partial<GuardianRow>
      >;
      student_guardians: Definition<
        StudentGuardianRow,
        RequiredFields<StudentGuardianRow, 'student_id' | 'guardian_id' | 'tenant_id'>,
        Partial<StudentGuardianRow>
      >;
      consent_records: Definition<
        ConsentRecordRow,
        RequiredFields<ConsentRecordRow, 'tenant_id' | 'student_id' | 'purpose' | 'purpose_version'>,
        Partial<ConsentRecordRow>
      >;
      privacy_requests: Definition<
        PrivacyRequestRow,
        RequiredFields<PrivacyRequestRow, 'subject_user_id' | 'request_type'>,
        Partial<PrivacyRequestRow>
      >;
      report_exports: Definition<
        ReportExportRow,
        RequiredFields<ReportExportRow, 'tenant_id' | 'requested_by' | 'scope_type'>,
        Partial<ReportExportRow>
      >;
      specialist_grants: Definition<
        SpecialistGrantRow,
        RequiredFields<
          SpecialistGrantRow,
          'tenant_id' | 'student_id' | 'specialist_id' | 'expires_at'
        >,
        Partial<SpecialistGrantRow>
      >;
      learning_goals: Definition<
        LearningGoalRow,
        RequiredFields<LearningGoalRow, 'tenant_id' | 'student_id' | 'grant_id' | 'title'>,
        Partial<LearningGoalRow>
      >;
      goal_progress: Definition<
        GoalProgressRow,
        RequiredFields<GoalProgressRow, 'tenant_id' | 'goal_id' | 'status' | 'percent'>,
        Partial<GoalProgressRow>
      >;
      specialist_notes: Definition<
        SpecialistNoteRow,
        RequiredFields<SpecialistNoteRow, 'tenant_id' | 'student_id' | 'grant_id' | 'observation'>,
        Partial<SpecialistNoteRow>
      >;
      interventions: Definition<
        InterventionRow,
        RequiredFields<
          InterventionRow,
          'tenant_id' | 'student_id' | 'grant_id' | 'intervention_type' | 'description'
        >,
        Partial<InterventionRow>
      >;
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: { Args: Record<string, never>; Returns: boolean };
      is_super_admin: { Args: Record<string, never>; Returns: boolean };
      is_platform_admin: { Args: Record<string, never>; Returns: boolean };
      has_tenant_membership: { Args: { p_tenant: string }; Returns: boolean };
      has_tenant_permission: {
        Args: { p_tenant: string; p_permission: string };
        Returns: boolean;
      };
      is_tenant_admin: { Args: { p_tenant: string }; Returns: boolean };
      can_access_branch: {
        Args: { p_tenant: string; p_branch: string };
        Returns: boolean;
      };
      shares_tenant_with_profile: { Args: { p_user: string }; Returns: boolean };
      consume_rate_limit: {
        Args: { p_key: string; p_window_seconds?: number; p_max?: number };
        Returns: boolean;
      };
      cleanup_expired_rate_limits: { Args: Record<string, never>; Returns: number };
      course_tenant_id: { Args: { p_course: string }; Returns: string };
      module_tenant_id: { Args: { p_module: string }; Returns: string };
      lesson_tenant_id: { Args: { p_lesson: string }; Returns: string };
      storage_object_tenant: { Args: { object_name: string }; Returns: string };
      create_content_asset_record: {
        Args: {
          p_tenant: string;
          p_lesson: string | null;
          p_file_name: string;
          p_storage_path: string;
          p_mime_type: string;
          p_file_size: number;
          p_alt_text: string | null;
          p_caption: string | null;
          p_captions_ref: string | null;
          p_transcript_ref: string | null;
          p_metadata: Json;
          p_uploaded_by: string;
        };
        Returns: string;
      };
      can_access_class: { Args: { p_tenant: string; p_class: string }; Returns: boolean };
      is_enrolled_in_class: { Args: { p_class: string }; Returns: boolean };
      is_published_course: { Args: { p_course: string }; Returns: boolean };
      can_read_course: { Args: { p_course: string }; Returns: boolean };
      course_id_for_lesson: { Args: { p_lesson: string }; Returns: string };
      can_access_assignment: { Args: { p_assignment: string }; Returns: boolean };
      can_access_submission: { Args: { p_submission: string }; Returns: boolean };
      submission_path_tenant: { Args: { object_name: string }; Returns: string };
      submission_path_assignment: { Args: { object_name: string }; Returns: string };
      submission_path_student: { Args: { object_name: string }; Returns: string };
      can_read_progress: { Args: { p_tenant: string; p_student: string }; Returns: boolean };
      lesson_is_completed: { Args: { p_lesson: string; p_student: string }; Returns: boolean };
      module_progress: { Args: { p_module: string; p_student: string }; Returns: Json };
      course_progress: { Args: { p_course: string; p_student: string }; Returns: Json };
      can_access_question_bank: { Args: { p_bank: string }; Returns: boolean };
      can_manage_question_bank: { Args: { p_bank: string }; Returns: boolean };
      can_manage_assessment: { Args: { p_assessment: string }; Returns: boolean };
      can_take_assessment: { Args: { p_assessment: string }; Returns: boolean };
      can_read_attempt: { Args: { p_attempt: string }; Returns: boolean };
      submit_assessment_attempt: { Args: { p_attempt: string }; Returns: string };
      can_access_conversation: { Args: { p_conversation: string }; Returns: boolean };
      can_write_conversation: { Args: { p_conversation: string }; Returns: boolean };
      can_read_announcement: { Args: { p_announcement: string }; Returns: boolean };
      is_linked_guardian: { Args: { p_student: string }; Returns: boolean };
      can_view_student: {
        Args: { p_tenant: string; p_student: string };
        Returns: boolean;
      };
      can_manage_governance: { Args: { p_tenant: string }; Returns: boolean };
      guardian_can_view: {
        Args: { p_tenant: string; p_student: string; p_area: string };
        Returns: boolean;
      };
      has_specialist_grant: {
        Args: { p_tenant: string; p_student: string; p_area: string };
        Returns: boolean;
      };
    };
    Enums: {
      product_status: AdvisoryStatus;
      message_status: MessageStatus;
      pilot_status: PilotStatus;
      question_type: QuestionType;
      review_status: ReviewStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row'];
