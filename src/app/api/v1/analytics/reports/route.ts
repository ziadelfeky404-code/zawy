import type { NextRequest } from 'next/server';
import { parseQuery } from '@/lib/api/body';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import {
  getClassReport,
  getOrganizationReport,
  getStudentReport,
} from '@/lib/analytics/report-service';
import { reportExportSchema } from '@/lib/analytics/validation';
import { requireUser } from '@/lib/auth/context';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const input = parseQuery(request, reportExportSchema);
    const auth = await requireUser();
    const report =
      input.scopeType === 'student' && input.scopeId
        ? await getStudentReport(auth, input.tenantId, input.scopeId)
        : input.scopeType === 'class' && input.scopeId
          ? await getClassReport(auth, input.tenantId, input.scopeId)
          : await getOrganizationReport(auth, input.tenantId, input.branchId);
    return apiSuccess({ report });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
