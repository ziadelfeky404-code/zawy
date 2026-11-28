'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/components/i18n-provider';

const TEACHER_ROLES = new Set(['owner', 'org_admin', 'teacher']);

function safeNextPath(value: string | null): string | null {
  return value && value.startsWith('/learn/') ? value : null;
}

export default function LearnSignInPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const { t } = useI18n();

  const destinationForUser = async (userId: string): Promise<string> => {
    const supabase = createClient();
    const [memberships, roles] = await Promise.all([
      supabase.from('organization_members').select('role_id').eq('user_id', userId).eq('status', 'active'),
      supabase.from('roles').select('id, code'),
    ]);
    if (memberships.error || roles.error) return '/learn/student';

    const codes = new Map((roles.data ?? []).map((role) => [role.id, role.code]));
    const isTeacher = (memberships.data ?? []).some((membership) =>
      TEACHER_ROLES.has(codes.get(membership.role_id) ?? ''),
    );
    return isTeacher ? '/learn/teacher' : '/learn/student';
  };

  useEffect(() => {
    const checkSession = async () => {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const requested = safeNextPath(new URLSearchParams(window.location.search).get('next'));
      router.replace(requested ?? (await destinationForUser(user.id)));
    };
    void checkSession();
  }, [router]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    try {
      const supabase = createClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError || !data.user) {
        setError(t('auth.signIn.error'));
        return;
      }

      const requested = safeNextPath(new URLSearchParams(window.location.search).get('next'));
      router.replace(requested ?? (await destinationForUser(data.user.id)));
    } catch {
      setError(t('auth.signIn.error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-muted p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl font-bold">{t('auth.signIn.title')}</CardTitle>
          <CardDescription>
            {t('brand.name')} — {t('learn.nav.student')}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
            <div aria-live="polite" role="status">
              {error && (
                <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="learn-email" className="text-sm font-medium">
                {t('auth.signIn.email')}
              </label>
              <Input
                id="learn-email"
                name="email"
                type="email"
                autoComplete="username"
                dir="ltr" lang="en"
                placeholder={t('form.emailPlaceholder')}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="learn-password" className="text-sm font-medium">
                {t('auth.signIn.password')}
              </label>
              <Input
                id="learn-password"
                name="password"
                type="password"
                autoComplete="current-password"
                dir="ltr" lang="en"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? t('auth.signIn.submitting') : t('auth.signIn.submit')}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
