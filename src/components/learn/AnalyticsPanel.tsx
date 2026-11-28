'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FormStatus, SelectField } from '@/components/forms/form-controls';
import { parseApiError } from '@/components/forms/public-form-api';
import { useI18n } from '@/components/i18n-provider';
import type { TranslationKey } from '@/i18n';
import type { FormPhase } from '@/components/forms/use-public-form';

type ScopeType = 'organization' | 'class' | 'student';

type CourseRow = {
  courseId: string;
  title: string;
  percent: number;
  completedLessons: number;
  totalLessons: number;
};

type Report =
  | {
      studentId: string;
      courses: CourseRow[];
      submissions: { submitted: number; reviewed: number; other: number };
      assessmentResults: { pending: number; reviewed: number };
    }
  | {
      classId: string;
      className: string;
      students: Array<{ studentId: string; averagePercent: number }>;
      averagePercent: number;
    }
  | {
      tenantId: string;
      branchId: string | null;
      courseCount: number;
      classCount: number;
      activeEnrollments: number;
      submissions: number;
      reviewedResults: number;
      branches: Array<{ branchId: string; name: string; activeEnrollments: number }>;
    };

type SelectOption = { id: string; name: string };

type Status = { phase: FormPhase; message: string; key?: TranslationKey };

const SCOPE_KEYS: Record<ScopeType, TranslationKey> = {
  organization: 'analytics.scope.organization',
  class: 'analytics.scope.class',
  student: 'analytics.scope.student',
};

function isOrganizationReport(report: Report | null): report is Extract<Report, { tenantId: string }> {
  return report !== null && 'tenantId' in report;
}

function isClassReport(report: Report | null): report is Extract<Report, { classId: string }> {
  return report !== null && 'classId' in report;
}

function isStudentReport(report: Report | null): report is Extract<Report, { studentId: string }> {
  return report !== null && 'studentId' in report;
}

export function AnalyticsPanel({
  tenantId,
  classes,
  students,
  canExport,
}: {
  tenantId: string;
  classes: SelectOption[];
  students: SelectOption[];
  canExport: boolean;
}) {
  const { t, locale } = useI18n();
  const [scopeType, setScopeType] = useState<ScopeType>('organization');
  const [scopeId, setScopeId] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [status, setStatus] = useState<Status>({ phase: 'idle', message: '' });

  const options = scopeType === 'class' ? classes : students;

  useEffect(() => {
    const controller = new AbortController();
    setStatus({ phase: 'submitting', message: '' });
    const params = new URLSearchParams({ tenantId, scopeType });
    if (scopeType !== 'organization' && scopeId) params.set('scopeId', scopeId);
    fetch(`/api/v1/analytics/reports?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        const payload = (await response.json().catch(() => ({}))) as {
          report?: Report;
          error?: { message?: string };
        };
        if (!response.ok || !payload.report) {
          throw new Error(payload.error?.message ?? t('analytics.error.loadFailed'));
        }
        setReport(payload.report);
        setStatus({ phase: 'success', message: '' });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setReport(null);
        setStatus({
          phase: 'error',
          message: error instanceof Error ? error.message : t('analytics.error.loadFailed'),
        });
      });
    return () => controller.abort();
  }, [tenantId, scopeType, scopeId, t]);

  function changeScope(next: ScopeType) {
    setScopeType(next);
    setScopeId(next === 'organization' ? '' : (next === 'class' ? classes[0]?.id : students[0]?.id) ?? '');
  }

  async function exportReport() {
    const key: TranslationKey = 'analytics.exportFailed';
    setStatus({ phase: 'submitting', message: t('analytics.exporting'), key });
    try {
      const response = await fetch('/api/v1/analytics/exports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          scopeType,
          ...(scopeType === 'organization' ? {} : { scopeId }),
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
        throw new Error(parseApiError(payload, t(key)));
      }
      const blob = await response.blob();
      const disposition = response.headers.get('content-disposition') ?? '';
      const filename = disposition.match(/filename="([^"]+)"/)?.[1] ?? 'report.csv';
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      setStatus({ phase: 'success', message: t('analytics.exportSuccess') });
    } catch (error) {
      setStatus({
        phase: 'error',
        message: error instanceof Error ? error.message : t(key),
        key,
      });
    }
  }

  const hasRows =
    isOrganizationReport(report) ||
    (isClassReport(report) && report.students.length > 0) ||
    (isStudentReport(report) && report.courses.length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-4">
        <SelectField
          id="analytics-scope"
          label={t('analytics.scope.label')}
          value={scopeType}
          onChange={(event) => changeScope(event.target.value as ScopeType)}
          options={(Object.keys(SCOPE_KEYS) as ScopeType[]).map((scope) => ({
            value: scope,
            label: t(SCOPE_KEYS[scope]),
          }))}
        />
        {scopeType !== 'organization' && (
          <SelectField
            id="analytics-scope-id"
            label={t(scopeType === 'class' ? 'analytics.selectClass' : 'analytics.selectStudent')}
            value={scopeId}
            onChange={(event) => setScopeId(event.target.value)}
            options={options.map((option) => ({ value: option.id, label: option.name }))}
          />
        )}
        {canExport && (
          <Button type="button" onClick={exportReport} disabled={status.phase === 'submitting'}>
            {t(status.phase === 'submitting' ? 'analytics.exporting' : 'analytics.export')}
          </Button>
        )}
      </div>

      <FormStatus phase={status.phase} message={status.message} />

      {!hasRows ? (
        <p className="text-muted-foreground">{t('analytics.noData')}</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {isOrganizationReport(report) && (
            <>
              <Card>
                <CardContent className="pt-6">
                  <p className="text-sm text-muted-foreground">{t('analytics.courses')}</p>
                  <p className="text-2xl font-bold">
                    {new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
                      numberingSystem: locale === 'ar' ? 'arab' : 'latn',
                    }).format(report.courseCount)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <p className="text-sm text-muted-foreground">{t('analytics.activeEnrollments')}</p>
                  <p className="text-2xl font-bold">
                    {new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
                      numberingSystem: locale === 'ar' ? 'arab' : 'latn',
                    }).format(report.activeEnrollments)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-6">
                  <p className="text-sm text-muted-foreground">{t('analytics.reviewedResults')}</p>
                  <p className="text-2xl font-bold">
                    {new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
                      numberingSystem: locale === 'ar' ? 'arab' : 'latn',
                    }).format(report.reviewedResults)}
                  </p>
                </CardContent>
              </Card>
            </>
          )}
          {isClassReport(report) && (
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">{t('analytics.averagePercent')}</p>
                <p className="text-2xl font-bold">
                  {new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
                    numberingSystem: locale === 'ar' ? 'arab' : 'latn',
                  }).format(report.averagePercent)}
                </p>
              </CardContent>
            </Card>
          )}
          {isStudentReport(report) &&
            report.courses.map((course) => (
              <Card key={course.courseId}>
                <CardContent className="space-y-1 pt-6">
                  <p className="font-medium" dir="auto">
                    {course.title}
                  </p>
                  <p className="text-2xl font-bold">
                    {new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', {
                      numberingSystem: locale === 'ar' ? 'arab' : 'latn',
                    }).format(course.percent)}
                  </p>
                </CardContent>
              </Card>
            ))}
        </div>
      )}
    </div>
  );
}
