'use client';

import { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n-provider';
import {
  LayoutDashboard,
  Package,
  MessageSquare,
  Users,
  Settings,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import type { TranslationKey } from '@/i18n';

export function AdminShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { t, dir } = useI18n();
  const [menuOpen, setMenuOpen] = useState(false);

  const navigation: Array<{ nameKey: TranslationKey; href: string; icon: typeof Package }> = [
    { nameKey: 'admin.dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
    { nameKey: 'admin.products', href: '/admin/products', icon: Package },
    { nameKey: 'admin.messages', href: '/admin/messages', icon: MessageSquare },
    { nameKey: 'admin.pilotRequests', href: '/admin/pilot-requests', icon: Users },
    { nameKey: 'admin.settings', href: '/admin/settings', icon: Settings },
  ];

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/admin/signin');
  };

  return (
    <div className="min-h-screen bg-muted" dir={dir}>
      <aside className="fixed inset-y-0 start-0 z-40 hidden w-64 flex-col border-e bg-card shadow-sm lg:flex">
        <div className="flex h-20 items-center border-b px-6">
          <span className="text-xl font-bold text-primary">
            {t('brand.name')} — {t('nav.admin')}
          </span>
        </div>
        <nav id="admin-sidebar" className="flex-1 space-y-1 p-4" aria-label={t('nav.admin')}>
          {navigation.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                  active
                    ? 'bg-primary/10 font-semibold text-primary'
                    : 'text-muted-foreground hover:bg-accent'
                }`}
              >
                <item.icon className="h-5 w-5" aria-hidden="true" />
                {t(item.nameKey)}
              </Link>
            );
          })}
        </nav>
        <div className="border-t p-4">
          <Button
            type="button"
            variant="ghost"
            className="w-full justify-start text-destructive hover:text-destructive"
            onClick={handleLogout}
          >
            <LogOut className="ms-2 h-5 w-5" aria-hidden="true" />
            {t('auth.signOut')}
          </Button>
        </div>
      </aside>

      <div className="lg:me-64">
        <header className="bg-card shadow-sm lg:hidden">
          <div className="flex items-center justify-between p-4">
            <span className="text-xl font-bold text-primary">{t('nav.admin')}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
              aria-expanded={menuOpen}
              aria-controls="admin-mobile-nav"
              onClick={() => setMenuOpen((value) => !value)}
            >
              {menuOpen ? (
                <X className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Menu className="h-6 w-6" aria-hidden="true" />
              )}
            </Button>
          </div>
          {menuOpen && (
            <nav id="admin-mobile-nav" className="space-y-1 px-4 pb-4">
              {navigation.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  aria-current={pathname === item.href ? 'page' : undefined}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-accent"
                >
                  <item.icon className="h-5 w-5" aria-hidden="true" />
                  {t(item.nameKey)}
                </Link>
              ))}
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-destructive hover:bg-destructive/10"
              >
                <LogOut className="h-5 w-5" aria-hidden="true" />
                {t('auth.signOut')}
              </button>
            </nav>
          )}
        </header>
        <main id="main-content" className="p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
