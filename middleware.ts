import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isLocale, localeCookieName } from '@/i18n';
import { requestIdFrom } from '@/lib/observability/logger';
import type { Database } from '@/types/database';

const CMS_ROLES = new Set(['admin', 'super_admin']);
const LOCALE_MAX_AGE = 60 * 60 * 24 * 365;

export async function middleware(request: NextRequest) {
  const requestId = requestIdFrom(request.headers);
  const withRequestId = (response: NextResponse) => {
    response.headers.set('x-request-id', requestId);
    return response;
  };

  // `?lang=` is the canonical entry point for the alternates declared in
  // metadata. Persist it before any Supabase work so it works without env.
  const requestedLocale = request.nextUrl.searchParams.get('lang');
  if (isLocale(requestedLocale)) {
    const cleanUrl = request.nextUrl.clone();
    cleanUrl.searchParams.delete('lang');
    const redirect = NextResponse.redirect(cleanUrl);
    redirect.cookies.set(localeCookieName, requestedLocale, {
      path: '/',
      maxAge: LOCALE_MAX_AGE,
      sameSite: 'lax',
      secure: request.nextUrl.protocol === 'https:',
    });
    return withRequestId(redirect);
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || !url.startsWith('https://') || !url.includes('.supabase.co')) {
    return withRequestId(NextResponse.next());
  }

  let response = withRequestId(NextResponse.next({ request }));

  const supabase = createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = withRequestId(NextResponse.next({ request }));
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  // Refreshing the session here is required by server components that cannot
  // write cookies (see src/lib/supabase/server.ts).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isAdminPage = pathname.startsWith('/admin') && pathname !== '/admin/signin';
  const isLearnPage = pathname.startsWith('/learn') && pathname !== '/learn/signin';
  if (!isAdminPage && !isLearnPage) return response;

  if (!user) {
    const signInUrl = new URL(isLearnPage ? '/learn/signin' : '/admin/signin', request.url);
    signInUrl.searchParams.set('next', `${pathname}${request.nextUrl.search}`);
    return withRequestId(NextResponse.redirect(signInUrl));
  }

  if (isAdminPage) {
    const { data: adminProfile } = await supabase
      .from('admin_profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();

    if (!adminProfile || !CMS_ROLES.has(adminProfile.role)) {
      const signInUrl = new URL('/admin/signin', request.url);
      signInUrl.searchParams.set('reason', 'forbidden');
      return withRequestId(NextResponse.redirect(signInUrl));
    }
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|logo.svg|og-image.png).*)'],
};
