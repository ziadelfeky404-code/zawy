import 'server-only';

import type { TranslationKey } from '@/i18n';
import { ApiError } from '@/lib/api/errors';
import {
  appendAuditEvent,
  requireTenantPermission,
  type AuthContext,
} from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/server';
import type { Json, Tables } from '@/types/database';
import { canSetFinalScore } from './review-policy';
import type {
  AccommodationInput,
  AnswerInput,
  AssessmentInput,
  AttemptInput,
  QuestionBankInput,
  QuestionInput,
  ResultReviewInput,
} from './validation';

export type QuestionBankRow = Tables<'question_banks'>;
export type QuestionRow = Tables<'questions'>;
export type AssessmentRow = Tables<'assessments'>;
export type AccommodationRow = Tables<'assessment_accommodations'>;
export type AttemptRow = Tables<'assessment_attempts'>;
export type AnswerRow = Tables<'assessment_answers'>;
export type ResultRow = Tables<'assessment_results'>;

export type PendingResultView = {
  result: ResultRow;
  attemptNumber: number;
  studentId: string;
  assessmentTitle: string;
  maxScore: number | null;
};

type Client = NonNullable<Awaited<ReturnType<typeof createClient>>>;

async function getClient(): Promise<Client> {
  const client = await createClient();
  if (!client) throw new ApiError(503, 'auth_unavailable', 'error.generic');
  return client;
}

function fail(error: { message: string }, key: TranslationKey = 'error.generic'): never {
  throw new ApiError(500, 'database_error', key, { detail: error.message });
}

export async function createQuestionBank(
  context: AuthContext,
  input: QuestionBankInput,
): Promise<QuestionBankRow> {
  requireTenantPermission(context, input.tenantId, 'question:write');
  const client = await getClient();
  const { data, error } = await client
    .from('question_banks')
    .insert({
      tenant_id: input.tenantId,
      course_id: input.courseId ?? null,
      class_id: input.classId ?? null,
      title: input.title,
      description: input.description ?? null,
      status: input.status,
      created_by: context.userId,
    })
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));
  return data;
}

export async function listQuestionBanks(
  context: AuthContext,
  tenantId: string,
): Promise<QuestionBankRow[]> {
  requireTenantPermission(context, tenantId, 'question:read');
  const client = await getClient();
  const { data, error } = await client
    .from('question_banks')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false });
  if (error) fail(error);
  return data ?? [];
}

export async function createQuestion(
  context: AuthContext,
  input: QuestionInput,
): Promise<QuestionRow> {
  requireTenantPermission(context, input.tenantId, 'question:write');
  const client = await getClient();
  const { data: bank, error: bankError } = await client
    .from('question_banks')
    .select('id')
    .eq('id', input.bankId)
    .eq('tenant_id', input.tenantId)
    .maybeSingle();
  if (bankError) fail(bankError);
  if (!bank) throw new ApiError(404, 'not_found', 'learn.error.notFound');

  const { data: question, error } = await client
    .from('questions')
    .insert({
      tenant_id: input.tenantId,
      bank_id: input.bankId,
      question_type: input.questionType,
      prompt: input.prompt,
      options: input.options as unknown as Json,
      position: input.position,
      points: input.points,
      status: input.status,
      accessibility_metadata: input.accessibilityMetadata as unknown as Json,
      created_by: context.userId,
    })
    .select('*')
    .single();
  if (error || !question) fail(error ?? new Error('no row returned'));

  const { error: answerError } = await client.from('question_answers').upsert(
    {
      question_id: question.id,
      tenant_id: input.tenantId,
      correct_options: input.correctOptions as unknown as Json,
      expected_text: input.expectedText ?? null,
      explanation: input.explanation ?? null,
    },
    { onConflict: 'question_id' },
  );
  if (answerError) fail(answerError);
  return question;
}

export async function listQuestions(
  context: AuthContext,
  tenantId: string,
  bankId: string,
): Promise<QuestionRow[]> {
  requireTenantPermission(context, tenantId, 'question:read');
  const client = await getClient();
  const { data, error } = await client
    .from('questions')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('bank_id', bankId)
    .order('position', { ascending: true });
  if (error) fail(error);
  return data ?? [];
}

export async function createAssessment(
  context: AuthContext,
  input: AssessmentInput,
): Promise<AssessmentRow> {
  requireTenantPermission(context, input.tenantId, 'assessment:write');
  const client = await getClient();
  const { data: questions, error: questionError } = await client
    .from('questions')
    .select('id')
    .eq('tenant_id', input.tenantId)
    .in('id', input.questionIds)
    .eq('status', 'published');
  if (questionError) fail(questionError);
  if ((questions ?? []).length !== new Set(input.questionIds).size) {
    throw new ApiError(400, 'validation_failed', 'assess.error.questionsRequired');
  }

  const { data: assessment, error } = await client
    .from('assessments')
    .insert({
      tenant_id: input.tenantId,
      bank_id: input.bankId ?? null,
      course_id: input.courseId ?? null,
      class_id: input.classId ?? null,
      title: input.title,
      instructions: input.instructions ?? null,
      status: input.status,
      time_limit_seconds: input.timeLimitSeconds ?? null,
      max_attempts: input.maxAttempts,
      due_at: input.dueAt ?? null,
      created_by: context.userId,
    })
    .select('*')
    .single();
  if (error || !assessment) fail(error ?? new Error('no row returned'));

  const { error: linkError } = await client.from('assessment_questions').insert(
    input.questionIds.map((questionId, index) => ({
      assessment_id: assessment.id,
      question_id: questionId,
      position: index + 1,
    })),
  );
  if (linkError) fail(linkError);
  return assessment;
}

export async function listAssessments(
  context: AuthContext,
  tenantId: string,
  status?: 'draft' | 'published' | 'archived',
): Promise<AssessmentRow[]> {
  requireTenantPermission(context, tenantId, 'assessment:read');
  const client = await getClient();
  let query = client
    .from('assessments')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false });
  if (status) query = query.eq('status', status);
  const { data, error } = await query;
  if (error) fail(error);
  return data ?? [];
}

/** Returns question content only. Answer keys remain in a separate RLS-protected table. */
export async function getAssessmentDetail(
  context: AuthContext,
  tenantId: string,
  assessmentId: string,
): Promise<{
  assessment: AssessmentRow;
  questions: Array<QuestionRow & { position: number }>;
  timeLimitSeconds: number | null;
}> {
  requireTenantPermission(context, tenantId, 'assessment:read');
  const client = await getClient();
  const { data: assessment, error } = await client
    .from('assessments')
    .select('*')
    .eq('id', assessmentId)
    .eq('tenant_id', tenantId)
    .maybeSingle();
  if (error) fail(error);
  if (!assessment) throw new ApiError(404, 'not_found', 'learn.error.notFound');

  const { data: links, error: linkError } = await client
    .from('assessment_questions')
    .select('question_id, position')
    .eq('assessment_id', assessmentId)
    .order('position', { ascending: true });
  if (linkError) fail(linkError);
  const orderedIds = (links ?? []).map((link) => link.question_id);
  if (orderedIds.length === 0) return { assessment, questions: [], timeLimitSeconds: null };

  const { data: questions, error: questionError } = await client
    .from('questions')
    .select('*')
    .eq('tenant_id', tenantId)
    .in('id', orderedIds);
  if (questionError) fail(questionError);
  const positions = new Map((links ?? []).map((link) => [link.question_id, link.position]));
  const questionMap = new Map((questions ?? []).map((question) => [question.id, question]));
  const visible = orderedIds
    .map((id) => {
      const question = questionMap.get(id);
      if (!question) return null;
      return { ...question, position: positions.get(id) ?? question.position };
    })
    .filter((question): question is QuestionRow & { position: number } => question !== null);

  const { data: accommodation } = await client
    .from('assessment_accommodations')
    .select('extra_time_seconds')
    .eq('assessment_id', assessmentId)
    .eq('student_id', context.userId)
    .maybeSingle();
  return {
    assessment,
    questions: visible,
    timeLimitSeconds: (assessment.time_limit_seconds ?? 0) +
      (accommodation?.extra_time_seconds ?? 0) || null,
  };
}

export async function createAccommodation(
  context: AuthContext,
  input: AccommodationInput,
): Promise<AccommodationRow> {
  requireTenantPermission(context, input.tenantId, 'assessment:review');
  const client = await getClient();
  const { data: assessment, error: assessmentError } = await client
    .from('assessments')
    .select('id')
    .eq('id', input.assessmentId)
    .eq('tenant_id', input.tenantId)
    .maybeSingle();
  if (assessmentError) fail(assessmentError);
  if (!assessment) throw new ApiError(404, 'not_found', 'learn.error.notFound');

  const { data, error } = await client
    .from('assessment_accommodations')
    .upsert(
      {
        tenant_id: input.tenantId,
        assessment_id: assessment.id,
        student_id: input.studentId,
        extra_time_seconds: input.extraTimeSeconds,
        allowed_attempts: input.allowedAttempts ?? null,
        notes: input.notes ?? null,
        created_by: context.userId,
      },
      { onConflict: 'assessment_id,student_id' },
    )
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));
  return data;
}

export async function startAttempt(
  context: AuthContext,
  input: AttemptInput,
): Promise<AttemptRow> {
  requireTenantPermission(context, input.tenantId, 'attempt:write');
  const client = await getClient();
  const { data: assessment, error: assessmentError } = await client
    .from('assessments')
    .select('id, status, max_attempts, tenant_id')
    .eq('id', input.assessmentId)
    .eq('tenant_id', input.tenantId)
    .maybeSingle();
  if (assessmentError) fail(assessmentError);
  if (!assessment || assessment.status !== 'published') {
    throw new ApiError(404, 'not_found', 'learn.error.notFound');
  }

  const { data: allowed, error: allowedError } = await client.rpc('can_take_assessment', {
    p_assessment: input.assessmentId,
  });
  if (allowedError) fail(allowedError);
  if (!allowed) {
    throw new ApiError(403, 'forbidden', 'assess.error.assessmentDenied');
  }

  const { data: accommodation } = await client
    .from('assessment_accommodations')
    .select('id, allowed_attempts')
    .eq('assessment_id', input.assessmentId)
    .eq('student_id', context.userId)
    .maybeSingle();
  const maxAttempts = accommodation?.allowed_attempts ?? assessment.max_attempts;

  const { data: previous } = await client
    .from('assessment_attempts')
    .select('attempt_number')
    .eq('assessment_id', input.assessmentId)
    .eq('student_id', context.userId)
    .order('attempt_number', { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextNumber = (previous?.attempt_number ?? 0) + 1;
  if (nextNumber > maxAttempts) {
    throw new ApiError(403, 'forbidden', 'assess.error.attemptClosed');
  }

  const { data, error } = await client
    .from('assessment_attempts')
    .insert({
      tenant_id: input.tenantId,
      assessment_id: input.assessmentId,
      student_id: context.userId,
      accommodation_id: accommodation?.id ?? null,
      attempt_number: nextNumber,
    })
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));
  return data;
}

export async function saveAnswer(
  context: AuthContext,
  attemptId: string,
  questionId: string,
  input: AnswerInput,
): Promise<AnswerRow> {
  requireTenantPermission(context, input.tenantId, 'attempt:write');
  const client = await getClient();
  const { data: attempt, error: attemptError } = await client
    .from('assessment_attempts')
    .select('id, assessment_id, status, student_id')
    .eq('id', attemptId)
    .eq('tenant_id', input.tenantId)
    .maybeSingle();
  if (attemptError) fail(attemptError);
  if (!attempt || attempt.student_id !== context.userId) {
    throw new ApiError(404, 'not_found', 'assess.error.attemptDenied');
  }
  if (attempt.status !== 'draft') {
    throw new ApiError(409, 'conflict', 'assess.error.attemptClosed');
  }

  const { data: link, error: linkError } = await client
    .from('assessment_questions')
    .select('question_id')
    .eq('assessment_id', attempt.assessment_id)
    .eq('question_id', questionId)
    .maybeSingle();
  if (linkError) fail(linkError);
  if (!link) throw new ApiError(404, 'not_found', 'learn.error.notFound');

  const { data, error } = await client
    .from('assessment_answers')
    .upsert(
      {
        tenant_id: input.tenantId,
        attempt_id: attemptId,
        question_id: questionId,
        selected_options: input.selectedOptions as unknown as Json,
        text_answer: input.textAnswer ?? null,
      },
      { onConflict: 'attempt_id,question_id' },
    )
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));
  return data;
}

export async function submitAttempt(
  context: AuthContext,
  attemptId: string,
  tenantId: string,
): Promise<ResultRow> {
  requireTenantPermission(context, tenantId, 'attempt:write');
  const client = await getClient();
  const { data: attempt, error: attemptError } = await client
    .from('assessment_attempts')
    .select('id, student_id')
    .eq('id', attemptId)
    .eq('tenant_id', tenantId)
    .maybeSingle();
  if (attemptError) fail(attemptError);
  if (!attempt || attempt.student_id !== context.userId) {
    throw new ApiError(404, 'not_found', 'assess.error.attemptDenied');
  }

  const { error } = await client.rpc('submit_assessment_attempt', { p_attempt: attemptId });
  if (error) {
    if (error.message.includes('attempt_already_submitted')) {
      throw new ApiError(409, 'conflict', 'assess.error.attemptClosed');
    }
    if (error.message.includes('attempt_expired')) {
      throw new ApiError(409, 'conflict', 'assess.error.timeExpired');
    }
    fail(error);
  }

  const { data: result, error: resultError } = await client
    .from('assessment_results')
    .select('*')
    .eq('attempt_id', attemptId)
    .maybeSingle();
  if (resultError) fail(resultError);
  if (!result) fail(new Error('result missing after submit'));

  await appendAuditEvent({
    tenantId,
    actorUserId: context.userId,
    action: 'assessment.attempt.submitted',
    resourceType: 'assessment_attempt',
    resourceId: attemptId,
  });
  return result;
}

export async function listPendingResults(
  context: AuthContext,
  tenantId: string,
): Promise<PendingResultView[]> {
  requireTenantPermission(context, tenantId, 'assessment:review');
  const client = await getClient();
  const { data: results, error } = await client
    .from('assessment_results')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('review_status', 'pending')
    .order('created_at', { ascending: true });
  if (error) fail(error);
  if (!results || results.length === 0) return [];

  const attemptIds = results.map((result) => result.attempt_id);
  const [attemptsResponse, assessmentsResponse] = await Promise.all([
    client
      .from('assessment_attempts')
      .select('id, attempt_number, student_id, assessment_id, max_score')
      .eq('tenant_id', tenantId)
      .in('id', attemptIds),
    client.from('assessments').select('id, title').eq('tenant_id', tenantId),
  ]);
  if (attemptsResponse.error) fail(attemptsResponse.error);
  if (assessmentsResponse.error) fail(assessmentsResponse.error);

  const attempts = new Map(
    (attemptsResponse.data ?? []).map((attempt) => [attempt.id, attempt]),
  );
  const assessments = new Map(
    (assessmentsResponse.data ?? []).map((assessment) => [assessment.id, assessment.title]),
  );
  return results.flatMap((result) => {
    const attempt = attempts.get(result.attempt_id);
    if (!attempt) return [];
    return [
      {
        result,
        attemptNumber: attempt.attempt_number,
        studentId: attempt.student_id,
        assessmentTitle: assessments.get(attempt.assessment_id) ?? attempt.assessment_id,
        maxScore: attempt.max_score,
      },
    ];
  });
}

export async function reviewResult(
  context: AuthContext,
  resultId: string,
  input: ResultReviewInput,
): Promise<ResultRow> {
  requireTenantPermission(context, input.tenantId, 'assessment:review');
  const client = await getClient();
  const { data: existing, error: lookupError } = await client
    .from('assessment_results')
    .select('id, tenant_id, attempt_id')
    .eq('id', resultId)
    .eq('tenant_id', input.tenantId)
    .maybeSingle();
  if (lookupError) fail(lookupError);
  if (!existing) throw new ApiError(404, 'not_found', 'learn.error.notFound');

  const { data: attempt, error: attemptError } = await client
    .from('assessment_attempts')
    .select('student_id')
    .eq('id', existing.attempt_id)
    .eq('tenant_id', input.tenantId)
    .maybeSingle();
  if (attemptError) fail(attemptError);
  if (!attempt) throw new ApiError(404, 'not_found', 'learn.error.notFound');
  if (!canSetFinalScore(context, input.tenantId, attempt.student_id)) {
    throw new ApiError(403, 'forbidden', 'assess.error.reviewDenied');
  }

  const { data, error } = await client
    .from('assessment_results')
    .update({
      final_score: input.finalScore,
      review_status: input.reviewStatus,
      reviewer_notes: input.reviewerNotes ?? null,
      reviewed_by: context.userId,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', resultId)
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'assessment.result.reviewed',
    resourceType: 'assessment_result',
    resourceId: resultId,
    metadata: { status: input.reviewStatus },
  });
  return data;
}
