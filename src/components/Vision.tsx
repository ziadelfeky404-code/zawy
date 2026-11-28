'use client';

import type { VisionMission } from '@/types/supabase';
import { useI18n } from '@/components/i18n-provider';
import { getDefaultContent } from '@/i18n/default-content';

interface VisionProps {
  items?: VisionMission[];
}

export function Vision({ items }: VisionProps) {
  const { locale } = useI18n();
  const defaults = getDefaultContent(locale).vision;

  const visionItem =
    items && items.length > 0
      ? items.find((item) => item.type === 'vision') ?? items[0]
      : defaults.item();

  return (
    <section id="vision" className="scroll-mt-24 py-32 relative overflow-hidden">
      <div className="absolute inset-0 bg-primary/5 -z-10" aria-hidden="true" />
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <h2 className="text-primary font-bold mb-6 tracking-wide uppercase">{visionItem.title}</h2>
        <p className="text-4xl md:text-5xl font-bold font-headline leading-tight text-foreground">
          {visionItem.content}
        </p>
      </div>
    </section>
  );
}
