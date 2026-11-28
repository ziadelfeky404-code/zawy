'use client';

import { useI18n } from '@/components/i18n-provider';
import { getDefaultContent } from '@/i18n/default-content';

interface AboutProps {
  title?: string;
  heading?: string;
  description?: string;
}

export function About({ title, heading, description }: AboutProps) {
  const { locale } = useI18n();
  const content = getDefaultContent(locale).about;

  return (
    <section id="about" className="scroll-mt-24 py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-sm font-semibold text-primary tracking-wider uppercase mb-3">
            {title || content.eyebrow}
          </h2>
          <p className="text-3xl md:text-4xl font-bold font-headline mb-8 text-foreground leading-snug">
            {heading || content.heading}
          </p>
          <div className="space-y-6 text-lg text-muted-foreground leading-relaxed">
            {(description || content.description).split('\n\n').map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
