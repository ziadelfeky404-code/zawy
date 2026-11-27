'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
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
import Link from 'next/link';

const navigation = [
  { name: 'لوحة التحكم', href: '/admin/dashboard', icon: LayoutDashboard },
  { name: 'المنتجات', href: '/admin/products', icon: Package },
  { name: 'الرسائل', href: '/admin/messages', icon: MessageSquare },
  { name: 'طلبات البرنامج', href: '/admin/pilot-requests', icon: Users },
  { name: 'الإعدادات', href: '/admin/settings', icon: Settings },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const isSignin = pathname === '/admin/signin';
  const [authorized, setAuthorized] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (isSignin) return;

    const checkAccess = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        router.replace('/admin/signin');
        return;
      }

      const { data: profile } = await supabase
        .from('admin_profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

      if (!profile) {
        await supabase.auth.signOut();
        router.replace('/admin/signin');
        return;
      }

      setAuthorized(true);
    };

    checkAccess();
  }, [isSignin, router]);

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/admin/signin');
  };

  if (isSignin) return <>{children}</>;

  if (!authorized) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-50 text-muted-foreground">جاري التحقق من الصلاحيات...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100" dir="rtl">
      <aside className="hidden lg:flex flex-col fixed top-0 right-0 bottom-0 w-64 bg-white border-l shadow-sm z-40">
        <div className="h-20 flex items-center px-6 border-b">
          <span className="font-bold text-xl text-primary">لوحة تحكم ذوي</span>
        </div>
        <nav className="flex-1 p-4 space-y-1">
          {navigation.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  active ? 'bg-primary/10 text-primary font-semibold' : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <item.icon className="w-5 h-5" />
                {item.name}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t">
          <Button variant="ghost" className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50" onClick={handleLogout}>
            <LogOut className="w-5 h-5 ml-2" />
            تسجيل الخروج
          </Button>
        </div>
      </aside>

      <div className="lg:mr-64">
        <header className="bg-white shadow-sm lg:hidden">
          <div className="flex items-center justify-between p-4">
            <span className="font-bold text-xl text-primary">لوحة التحكم</span>
            <Button variant="ghost" size="icon" aria-label={menuOpen ? 'إغلاق القائمة' : 'فتح القائمة'} onClick={() => setMenuOpen((value) => !value)}>
              {menuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </Button>
          </div>
          {menuOpen && (
            <nav className="px-4 pb-4 space-y-1">
              {navigation.map((item) => (
                <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)} className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-100">
                  <item.icon className="w-5 h-5" />
                  {item.name}
                </Link>
              ))}
              <button onClick={handleLogout} className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-sm text-red-600 hover:bg-red-50">
                <LogOut className="w-5 h-5" />
                تسجيل الخروج
              </button>
            </nav>
          )}
        </header>
        <main className="p-6">{children}</main>
      </div>
    </div>
  );
}
