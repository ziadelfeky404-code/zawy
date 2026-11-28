'use client';

import type { WhyUsItem } from '@/types/supabase';
import {
  CheckCircle2,
  Globe,
  ShieldCheck,
  HeartHandshake,
  HandHeart,
  Wallet,
  Layers,
} from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import { getDefaultContent } from '@/i18n/default-content';

interface WhyUsProps {
  items?: WhyUsItem[];
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  check: CheckCircle2,
  globe: Globe,
  shield: ShieldCheck,
  heart: HeartHandshake,
  'hand-heart': HandHeart,
  'shield-check': ShieldCheck,
  'dollar-sign': Wallet,
  layers: Layers,
  smile: CheckCircle2,
};

export function WhyUs({ items }: WhyUsProps) {
  const { locale } = useI18n();
  const content = getDefaultContent(locale).whyUs;
  const visibleItems = items && items.length > 0 ? items : content.items();

  return (
    <section className="scroll-mt-24 py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-16 items-center">
          <div>
            <h2 className="text-3xl md:text-4xl font-bold font-headline mb-8">{content.title}</h2>
            <p className="text-lg text-muted-foreground mb-8 leading-relaxed">{content.intro}</p>
            <div className="space-y-4">
              {content.points.map((point) => (
                <p key={point} className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-primary shrink-0 mt-1" aria-hidden="true" />
                  <span className="text-foreground/90">{point}</span>
                </p>
              ))}
            </div>
          </div>
          <div className="grid sm:grid-cols-2 gap-6">
            {visibleItems.map((item) => {
              const Icon = item.icon_name ? iconMap[item.icon_name] ?? CheckCircle2 : CheckCircle2;
              return (
                <div
                  key={item.id}
                  className="p-8 rounded-2xl bg-background border border-border/50 hover:border-primary/20 transition-colors"
                >
                  <Icon className="w-10 h-10 text-primary mb-6" aria-hidden="true" />
                  <h3 className="text-xl font-bold mb-3">{item.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
