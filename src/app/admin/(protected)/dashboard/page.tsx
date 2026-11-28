'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Package, MessageSquare, Users, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useI18n } from '@/components/i18n-provider';
import type { TranslationKey } from '@/i18n';

export const dynamic = 'force-dynamic';

export default function DashboardPage() {
  const { t, formatNumber } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const [stats, setStats] = useState({
    products: 0,
    messages: 0,
    pilotRequests: 0,
    unreadMessages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchStats = useCallback(async () => {
    try {
      const [productsRes, messagesRes, pilotRes] = await Promise.all([
        supabase.from('products').select('id', { count: 'exact', head: true }),
        supabase
          .from('contact_messages')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'new'),
        supabase.from('pilot_requests').select('id', { count: 'exact', head: true }),
      ]);

      if (productsRes.error || messagesRes.error || pilotRes.error) {
        throw new Error(t('admin.dashboard.loadError'));
      }

      setStats({
        products: productsRes.count ?? 0,
        messages: messagesRes.count ?? 0,
        pilotRequests: pilotRes.count ?? 0,
        unreadMessages: messagesRes.count ?? 0,
      });
    } catch {
      setError(t('admin.dashboard.genericError'));
    } finally {
      setLoading(false);
    }
  }, [supabase, t]);

  useEffect(() => {
    void fetchStats();
  }, [fetchStats]);

  const cards: Array<{
    titleKey: TranslationKey;
    value: number;
    icon: typeof Package;
    href: string;
    color: string;
  }> = [
    {
      titleKey: 'admin.products',
      value: stats.products,
      icon: Package,
      href: '/admin/products',
      color: 'bg-blue-600',
    },
    {
      titleKey: 'admin.dashboard.newMessages',
      value: stats.unreadMessages,
      icon: MessageSquare,
      href: '/admin/messages',
      color: 'bg-green-700',
    },
    {
      titleKey: 'admin.dashboard.pilotRequests',
      value: stats.pilotRequests,
      icon: Users,
      href: '/admin/pilot-requests',
      color: 'bg-purple-700',
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">{t('admin.dashboard')}</h1>

      <div aria-live="polite" aria-atomic="true">
        {error && (
          <div role="alert" className="p-4 mb-4 bg-red-100 text-red-800 rounded-lg">
            {error}
          </div>
        )}
      </div>

      {loading ? (
        <div className="text-center py-8" role="status">
          {t('admin.loading')}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-3">
          {cards.map((card) => (
            <Link key={card.titleKey} href={card.href}>
              <Card className="hover:shadow-lg transition-shadow cursor-pointer">
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground mb-1">{t(card.titleKey)}</p>
                      <p className="text-3xl font-bold">{formatNumber(card.value)}</p>
                    </div>
                    <div
                      className={`w-12 h-12 rounded-full ${card.color} flex items-center justify-center shrink-0`}
                    >
                      <card.icon className="w-6 h-6 text-white" aria-hidden="true" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">{t('admin.dashboard.latestMessages')}</CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href="/admin/messages"
              className="flex items-center justify-between gap-2 text-primary hover:underline"
            >
              {t('admin.dashboard.viewAllMessages')}
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              {t('admin.dashboard.latestPilotRequests')}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Link
              href="/admin/pilot-requests"
              className="flex items-center justify-between gap-2 text-primary hover:underline"
            >
              {t('admin.dashboard.viewAllRequests')}
              <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
