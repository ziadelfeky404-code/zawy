import type { NextRequest } from 'next/server';
import { apiErrorResponse, apiSuccess, requestLocale } from '@/lib/api/errors';
import { requireUser } from '@/lib/auth/context';
import { listLinkedStudents } from '@/lib/governance/governance-service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const auth = await requireUser();
    const links = await listLinkedStudents(auth);
    return apiSuccess({
      links: links.map((link) => ({
        studentId: link.student_id,
        tenantId: link.tenant_id,
        canViewProgress: link.can_view_progress,
        canViewConsent: link.can_view_consent,
        canMessage: link.can_message,
      })),
    });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
