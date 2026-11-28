'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useI18n } from '@/components/i18n-provider';

const CMS_ROLES = new Set(['admin', 'super_admin']);

function safeNextPath(value: string | null): string {
  return value && value.startsWith('/admin/') ? value : '/admin/dashboard';
}

export default function SigninPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const { t } = useI18n();

  useEffect(() => {
    const checkSession = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('admin_profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();
      if (profile && CMS_ROLES.has(profile.role)) {
        router.replace(safeNextPath(new URLSearchParams(window.location.search).get('next')));
      }
    };
    checkSession();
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
        // Do not render provider internals to the user.
        setError(t('auth.signIn.error'));
        return;
      }

      const { data: profile } = await supabase
        .from('admin_profiles')
        .select('role')
        .eq('id', data.user.id)
        .maybeSingle();

      if (!profile || !CMS_ROLES.has(profile.role)) {
        await supabase.auth.signOut();
        setError(t('auth.forbidden'));
        return;
      }

      router.replace(safeNextPath(new URLSearchParams(window.location.search).get('next')));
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
          <CardDescription>{t('nav.admin')} — {t('brand.name')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate={false}>
            <div aria-live="polite" role="status">
              {error && (
                <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                  {error}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <label htmlFor="admin-email" className="text-sm font-medium">
                {t('auth.signIn.email')}
              </label>
              <Input
                id="admin-email"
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
              <label htmlFor="admin-password" className="text-sm font-medium">
                {t('auth.signIn.password')}
              </label>
              <Input
                id="admin-password"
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
