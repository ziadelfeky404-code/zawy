import { NextResponse, type NextRequest } from 'next/server';
import { logStructured, requestIdFrom } from '@/lib/observability/logger';

export const dynamic = 'force-dynamic';

function isPublicSupabaseUrl(value: string | undefined): boolean {
  return !!value && value.startsWith('https://') && value.includes('.supabase.co');
}

export function GET(request: NextRequest) {
  const requestId = requestIdFrom(request.headers);
  const checks = {
    supabaseUrl: isPublicSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
    supabaseAnonKey: !!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    serviceRole: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
    errorSink: !!process.env.OBSERVABILITY_WEBHOOK_URL,
  };
  const healthy = checks.supabaseUrl && checks.supabaseAnonKey;
  logStructured('info', 'health.check', { requestId, healthy });

  return NextResponse.json(
    {
      status: healthy ? 'ok' : 'degraded',
      checks,
      timestamp: new Date().toISOString(),
    },
    {
      status: healthy ? 200 : 503,
      headers: {
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Request-Id': requestId,
      },
    },
  );
}
