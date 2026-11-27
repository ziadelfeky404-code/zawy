import type { WhoWeServeItem } from '@/types/supabase';
import { Baby, Users, House, School, Stethoscope, UserCheck, Building2 } from 'lucide-react';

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

const defaultItems: WhoWeServeItem[] = [
  { id: '1', title: 'الأطفال', description: 'الأطفال ذوو الاحتياجات التعليمية الخاصة', icon_name: 'child', display_order: 1, is_published: true, created_at: '', updated_at: '' },
  { id: '2', title: 'العائلات', description: 'أسر الأطفال الذين يحتاجون دعماً تعليمياً', icon_name: 'users', display_order: 2, is_published: true, created_at: '', updated_at: '' },
  { id: '3', title: 'المدارس', description: 'المدارس العامة والخاصة', icon_name: 'school', display_order: 3, is_published: true, created_at: '', updated_at: '' },
  { id: '4', title: 'مراكز التربية الخاصة', description: 'مراكز التأهيل والتدريب المتخصصة', icon_name: 'building', display_order: 4, is_published: true, created_at: '', updated_at: '' },
  { id: '5', title: 'الأخصائيين النفسيين', description: 'الأخصائيون والتربويون المتخصصون', icon_name: 'user-check', display_order: 5, is_published: true, created_at: '', updated_at: '' },
];

export function WhoWeServe({ items }: WhoWeServeProps) {
  const visibleItems = (items && items.length > 0) ? items : defaultItems;

  return (
    <section className="scroll-mt-24 py-20 bg-background/50 border-y">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h2 className="text-2xl font-bold text-center mb-12">لمن نصنع حلولنا؟</h2>
        <div className="flex flex-wrap justify-center gap-8 md:gap-12">
          {visibleItems.map((item) => {
            const Icon = item.icon_name ? iconMap[item.icon_name] || Users : Users;
            return (
              <div key={item.id} className="flex flex-col items-center gap-3 group max-w-[180px] text-center">
                <div className="w-20 h-20 rounded-full bg-white shadow-md flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all duration-300">
                  <Icon className="w-10 h-10" />
                </div>
                <span className="text-sm font-bold text-muted-foreground group-hover:text-primary transition-colors">{item.title}</span>
                {item.description && (
                  <span className="text-xs text-muted-foreground leading-relaxed">{item.description}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
