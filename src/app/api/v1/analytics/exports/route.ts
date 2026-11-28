import { NextResponse, type NextRequest } from 'next/server';
import { parseJsonBody } from '@/lib/api/body';
import { apiErrorResponse, requestLocale } from '@/lib/api/errors';
import { createReportExport } from '@/lib/analytics/report-service';
import { reportExportSchema } from '@/lib/analytics/validation';
import { requireUser } from '@/lib/auth/context';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const locale = requestLocale(request);
  try {
    const input = await parseJsonBody(request, reportExportSchema);
    const auth = await requireUser();
    const result = await createReportExport(auth, input);
    return new NextResponse(result.csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${result.filename}"`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Report-Export-Id': result.exportId,
      },
    });
  } catch (error) {
    return apiErrorResponse(error, locale);
  }
}
