'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  FormStatus,
  SelectField,
  TextareaField,
  TextField,
} from '@/components/forms/form-controls';
import { parseApiError } from '@/components/forms/public-form-api';
import type { FormPhase } from '@/components/forms/use-public-form';
import { useI18n } from '@/components/i18n-provider';
import { formatDate, type TranslationKey } from '@/i18n';

type StudentOption = { id: string; name: string };
type AssignedStudent = {
  studentId: string;
  tenantId: string;
  displayName: string;
  expiresAt: string;
  canViewProfile: boolean;
  canWriteNotes: boolean;
  canWriteGoals: boolean;
};
type Grant = { id: string; specialist_id: string; expires_at: string };
type Goal = {
  id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  status: 'active' | 'achieved' | 'closed';
};
type Progress = { id: string; status: 'on_track' | 'at_risk' | 'achieved'; percent: number; note: string | null };
type Note = { id: string; observation: string; created_at: string };
type Intervention = {
  id: string;
  intervention_type: 'instructional' | 'accessibility' | 'behavioral_support' | 'family_support';
  description: string;
  status: 'planned' | 'active' | 'completed' | 'stopped';
};
type Summary = {
  capabilities: { canViewProfile: boolean; canWriteNotes: boolean; canWriteGoals: boolean };
  profile: { grade_level: string | null; educational_context: string | null } | null;
  grants: Grant[];
  goals: Array<{ goal: Goal; progress: Progress[] }>;
  notes: Note[];
  interventions: Intervention[];
};

type Status = { phase: FormPhase; message: string };

const INTERVENTION_KEYS: Record<Intervention['intervention_type'], TranslationKey> = {
  instructional: 'specialist.interventionType.instructional',
  accessibility: 'specialist.interventionType.accessibility',
  behavioral_support: 'specialist.interventionType.behavioral_support',
  family_support: 'specialist.interventionType.family_support',
};

const PROGRESS_KEYS: Record<Progress['status'], TranslationKey> = {
  on_track: 'specialist.progressStatus.on_track',
  at_risk: 'specialist.progressStatus.at_risk',
  achieved: 'specialist.progressStatus.achieved',
};

async function submit(url: string, body: Record<string, unknown>, fallback: string) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new Error(parseApiError(payload, fallback));
  }
}

export function SpecialistPanel({
  tenantId,
  students,
  selectedStudentId,
  summary,
  canManageGrants,
  studentOptions,
  specialistOptions,
}: {
  tenantId: string;
  students: AssignedStudent[];
  selectedStudentId: string | null;
  summary: Summary | null;
  canManageGrants: boolean;
  studentOptions: StudentOption[];
  specialistOptions: StudentOption[];
}) {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [status, setStatus] = useState<Status>({ phase: 'idle', message: '' });
  const [goalTitle, setGoalTitle] = useState('');
  const [goalDescription, setGoalDescription] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [progressState, setProgressState] = useState<Record<string, { status: Progress['status']; percent: number; note: string }>>({});
  const [note, setNote] = useState('');
  const [interventionType, setInterventionType] = useState<Intervention['intervention_type']>('instructional');
  const [interventionDescription, setInterventionDescription] = useState('');
  const [grantStudent, setGrantStudent] = useState(studentOptions[0]?.id ?? '');
  const [grantSpecialist, setGrantSpecialist] = useState(specialistOptions[0]?.id ?? '');
  const [grantExpiry, setGrantExpiry] = useState('');

  const selected = students.find((student) => student.studentId === selectedStudentId) ?? null;
  const capabilities = summary?.capabilities ?? { canViewProfile: false, canWriteNotes: false, canWriteGoals: false };

  function resetStatus() {
    setStatus({ phase: 'submitting', message: '' });
  }

  async function run(action: () => Promise<void>, successKey: TranslationKey) {
    resetStatus();
    try {
      await action();
      setStatus({ phase: 'success', message: t(successKey) });
      router.refresh();
    } catch (error) {
      setStatus({
        phase: 'error',
        message: error instanceof Error ? error.message : t('specialist.failed'),
      });
    }
  }

  if (students.length === 0 && !canManageGrants) {
    return <p className="text-muted-foreground">{t('specialist.noStudents')}</p>;
  }

  return (
    <div className="space-y-8">
      {students.length > 0 && (
        <nav aria-label={t('specialist.selectStudent')}>
          <ul className="flex flex-wrap gap-2">
            {students.map((student) => {
              const active = student.studentId === selectedStudentId;
              return (
                <li key={student.studentId}>
                  <Link
                    href={`/learn/specialist?student=${encodeURIComponent(student.studentId)}`}
                    aria-current={active ? 'page' : undefined}
                    className={`block rounded-lg px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      active ? 'bg-primary text-primary-foreground' : 'border hover:bg-accent'
                    }`}
                  >
                    {student.displayName}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}

      <FormStatus phase={status.phase} message={status.message} />

      {selected && summary && (
        <div className="grid gap-6 lg:grid-cols-2">
          {capabilities.canViewProfile && (
            <section aria-labelledby="specialist-profile-heading">
              <h2 id="specialist-profile-heading" className="mb-4 text-xl font-semibold">
                {t('specialist.profile.title')}
              </h2>
              <Card>
                <CardContent className="space-y-2 pt-6">
                  {summary.profile ? (
                    <>
                      <p className="text-sm text-muted-foreground">{t('specialist.profile.grade')}</p>
                      <p dir="auto">{summary.profile.grade_level ?? '—'}</p>
                      <p className="text-sm text-muted-foreground">{t('specialist.profile.context')}</p>
                      <p dir="auto">{summary.profile.educational_context ?? '—'}</p>
                    </>
                  ) : (
                    <p className="text-muted-foreground">{t('specialist.noProfile')}</p>
                  )}
                </CardContent>
              </Card>
            </section>
          )}

          {capabilities.canWriteGoals && (
            <section aria-labelledby="specialist-goals-heading">
              <h2 id="specialist-goals-heading" className="mb-4 text-xl font-semibold">
                {t('specialist.goals')}
              </h2>
              <Card>
                <CardContent className="space-y-4 pt-6">
                  {summary.goals.length === 0 ? (
                    <p className="text-muted-foreground">{t('specialist.noRecords')}</p>
                  ) : (
                    <ul className="space-y-4">
                      {summary.goals.map(({ goal, progress }) => {
                        const draft = progressState[goal.id] ?? {
                          status: 'on_track' as const,
                          percent: 0,
                          note: '',
                        };
                        return (
                          <li key={goal.id} className="space-y-2 rounded-lg border p-3">
                            <p className="font-medium" dir="auto">
                              {goal.title}
                            </p>
                            {goal.description && (
                              <p className="text-sm text-muted-foreground" dir="auto">
                                {goal.description}
                              </p>
                            )}
                            {progress.length > 0 && (
                              <p className="text-sm">
                                {t(PROGRESS_KEYS[progress[0].status])} · {progress[0].percent}
                              </p>
                            )}
                            <div className="flex flex-wrap gap-3">
                              <SelectField
                                id={`progress-status-${goal.id}`}
                                label={t('specialist.goal.progress')}
                                value={draft.status}
                                onChange={(event) =>
                                  setProgressState((current) => ({
                                    ...current,
                                    [goal.id]: {
                                      ...draft,
                                      status: event.target.value as Progress['status'],
                                    },
                                  }))
                                }
                                options={(Object.keys(PROGRESS_KEYS) as Progress['status'][]).map((key) => ({
                                  value: key,
                                  label: t(PROGRESS_KEYS[key]),
                                }))}
                              />
                              <TextField
                                id={`progress-percent-${goal.id}`}
                                label={t('specialist.goal.progressPercent')}
                                type="number"
                                min={0}
                                max={100}
                                value={draft.percent}
                                onChange={(event) =>
                                  setProgressState((current) => ({
                                    ...current,
                                    [goal.id]: { ...draft, percent: Number(event.target.value) },
                                  }))
                                }
                              />
                            </div>
                            <TextareaField
                              id={`progress-note-${goal.id}`}
                              label={t('specialist.goal.progressNote')}
                              value={draft.note}
                              onChange={(event) =>
                                setProgressState((current) => ({
                                  ...current,
                                  [goal.id]: { ...draft, note: event.target.value },
                                }))
                              }
                            />
                            <Button
                              type="button"
                              onClick={() =>
                                run(async () => {
                                  await submit(`/api/v1/specialist/goals/${goal.id}/progress`, {
                                    tenantId,
                                    goalId: goal.id,
                                    status: draft.status,
                                    percent: draft.percent,
                                    ...(draft.note ? { note: draft.note } : {}),
                                  }, t('specialist.failed'));
                                }, 'specialist.saved')
                              }
                            >
                              {t('specialist.goal.recordProgress')}
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <div className="space-y-3 border-t pt-4">
                    <TextField
                      id="goal-title"
                      label={t('specialist.goal.title')}
                      value={goalTitle}
                      onChange={(event) => setGoalTitle(event.target.value)}
                    />
                    <TextareaField
                      id="goal-description"
                      label={t('specialist.goal.description')}
                      value={goalDescription}
                      onChange={(event) => setGoalDescription(event.target.value)}
                    />
                    <TextField
                      id="goal-target"
                      label={t('specialist.goal.targetDate')}
                      type="date"
                      value={goalTarget}
                      onChange={(event) => setGoalTarget(event.target.value)}
                    />
                    <Button
                      type="button"
                      onClick={() =>
                        run(async () => {
                          await submit('/api/v1/specialist/goals', {
                            tenantId,
                            studentId: selected.studentId,
                            title: goalTitle,
                            ...(goalDescription ? { description: goalDescription } : {}),
                            ...(goalTarget ? { targetDate: goalTarget } : {}),
                          }, t('specialist.failed'));
                          setGoalTitle('');
                          setGoalDescription('');
                          setGoalTarget('');
                        }, 'specialist.saved')
                      }
                    >
                      {t('specialist.goals.add')}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </section>
          )}

          {capabilities.canWriteNotes && (
            <>
              <section aria-labelledby="specialist-notes-heading">
                <h2 id="specialist-notes-heading" className="mb-4 text-xl font-semibold">
                  {t('specialist.notes')}
                </h2>
                <Card>
                  <CardContent className="space-y-4 pt-6">
                    {summary.notes.length === 0 ? (
                      <p className="text-muted-foreground">{t('specialist.noRecords')}</p>
                    ) : (
                      <ul className="space-y-3">
                        {summary.notes.map((item) => (
                          <li key={item.id} className="rounded-lg border p-3">
                            <p dir="auto">{item.observation}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatDate(locale, item.created_at)}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                    <TextareaField
                      id="specialist-note"
                      label={t('specialist.note.observation')}
                      value={note}
                      onChange={(event) => setNote(event.target.value)}
                    />
                    <Button
                      type="button"
                      onClick={() =>
                        run(async () => {
                          await submit('/api/v1/specialist/notes', {
                            tenantId,
                            studentId: selected.studentId,
                            observation: note,
                          }, t('specialist.failed'));
                          setNote('');
                        }, 'specialist.saved')
                      }
                    >
                      {t('specialist.note.add')}
                    </Button>
                  </CardContent>
                </Card>
              </section>

              <section aria-labelledby="specialist-interventions-heading">
                <h2 id="specialist-interventions-heading" className="mb-4 text-xl font-semibold">
                  {t('specialist.interventions')}
                </h2>
                <Card>
                  <CardContent className="space-y-4 pt-6">
                    {summary.interventions.length === 0 ? (
                      <p className="text-muted-foreground">{t('specialist.noRecords')}</p>
                    ) : (
                      <ul className="space-y-3">
                        {summary.interventions.map((item) => (
                          <li key={item.id} className="rounded-lg border p-3">
                            <p className="text-sm font-medium">{t(INTERVENTION_KEYS[item.intervention_type])}</p>
                            <p dir="auto">{item.description}</p>
                          </li>
                        ))}
                      </ul>
                    )}
                    <SelectField
                      id="intervention-type"
                      label={t('specialist.intervention.type')}
                      value={interventionType}
                      onChange={(event) =>
                        setInterventionType(event.target.value as Intervention['intervention_type'])
                      }
                      options={(Object.keys(INTERVENTION_KEYS) as Intervention['intervention_type'][]).map(
                        (key) => ({ value: key, label: t(INTERVENTION_KEYS[key]) }),
                      )}
                    />
                    <TextareaField
                      id="intervention-description"
                      label={t('specialist.intervention.description')}
                      value={interventionDescription}
                      onChange={(event) => setInterventionDescription(event.target.value)}
                    />
                    <Button
                      type="button"
                      onClick={() =>
                        run(async () => {
                          await submit('/api/v1/specialist/interventions', {
                            tenantId,
                            studentId: selected.studentId,
                            interventionType,
                            description: interventionDescription,
                          }, t('specialist.failed'));
                          setInterventionDescription('');
                        }, 'specialist.saved')
                      }
                    >
                      {t('specialist.intervention.add')}
                    </Button>
                  </CardContent>
                </Card>
              </section>
            </>
          )}
        </div>
      )}

      {canManageGrants && (
        <section aria-labelledby="specialist-grants-heading" className="border-t pt-6">
          <h2 id="specialist-grants-heading" className="mb-4 text-xl font-semibold">
            {t('specialist.grant.title')}
          </h2>
          <Card>
            <CardContent className="space-y-4 pt-6">
              {selected && summary && summary.grants.length > 0 && (
                <ul className="space-y-3">
                  {summary.grants.map((grant) => (
                    <li
                      key={grant.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
                    >
                      <span className="text-sm text-muted-foreground">
                        {formatDate(locale, grant.expires_at)}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          run(async () => {
                            await submit(`/api/v1/specialist/grants/${grant.id}/revoke`, {
                              tenantId,
                            }, t('specialist.failed'));
                          }, 'specialist.grant.revoked')
                        }
                      >
                        {t('specialist.grant.revoke')}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="flex flex-wrap gap-4">
                <SelectField
                  id="grant-student"
                  label={t('specialist.grant.student')}
                  value={grantStudent}
                  onChange={(event) => setGrantStudent(event.target.value)}
                  options={studentOptions.map((option) => ({ value: option.id, label: option.name }))}
                />
                <SelectField
                  id="grant-specialist"
                  label={t('specialist.grant.specialist')}
                  value={grantSpecialist}
                  onChange={(event) => setGrantSpecialist(event.target.value)}
                  options={specialistOptions.map((option) => ({ value: option.id, label: option.name }))}
                />
                <TextField
                  id="grant-expiry"
                  label={t('specialist.grant.expires')}
                  type="datetime-local"
                  value={grantExpiry}
                  onChange={(event) => setGrantExpiry(event.target.value)}
                />
              </div>
              <Button
                type="button"
                onClick={() =>
                  run(async () => {
                    await submit('/api/v1/specialist/grants', {
                      tenantId,
                      studentId: grantStudent,
                      specialistId: grantSpecialist,
                      expiresAt: new Date(grantExpiry).toISOString(),
                    }, t('specialist.failed'));
                  }, 'specialist.grant.created')
                }
              >
                {t('specialist.grant.create')}
              </Button>
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}
