'use client';

import type { WhoWeServeItem } from '@/types/supabase';
import { Baby, Users, House, School, Stethoscope, UserCheck, Building2 } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import { getDefaultContent } from '@/i18n/default-content';

interface WhoWeServeProps {
  items?: WhoWeServeItem[];
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  child: Baby,
  users: Users,
  home: House,
  school: School,
  stethoscope: Stethoscope,
  'user-check': UserCheck,
  building: Building2,
};

export function WhoWeServe({ items }: WhoWeServeProps) {
  const { locale } = useI18n();
  const content = getDefaultContent(locale).whoWeServe;
  const visibleItems = items && items.length > 0 ? items : content.items();

  return (
    <section className="scroll-mt-24 py-20 bg-background/50 border-y">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-center mb-12">{content.title}</h2>
        <div className="flex flex-wrap justify-center gap-8 md:gap-12">
          {visibleItems.map((item) => {
            const Icon = item.icon_name ? iconMap[item.icon_name] ?? Users : Users;
            return (
              <div
                key={item.id}
                className="flex flex-col items-center gap-3 group max-w-[180px] text-center"
              >
                <div className="w-20 h-20 rounded-full bg-white shadow-md flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all duration-300">
                  <Icon className="w-10 h-10" aria-hidden="true" />
                </div>
                <span className="text-sm font-bold text-muted-foreground group-hover:text-primary transition-colors">
                  {item.title}
                </span>
                {item.description && (
                  <span className="text-xs text-muted-foreground leading-relaxed">
                    {item.description}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
