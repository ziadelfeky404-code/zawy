'use client';

import { Button } from '@/components/ui/button';
import Image from 'next/image';
import Link from 'next/link';
import { useI18n } from '@/components/i18n-provider';
import { getDefaultContent } from '@/i18n/default-content';

interface HeroProps {
  title?: string;
  subtitle?: string;
  ctaPrimary?: string;
  ctaSecondary?: string;
}

export function Hero(props: HeroProps) {
  const { t, locale } = useI18n();
  const content = getDefaultContent(locale).hero;

  const title = props.title || t('home.hero.title');
  const subtitle = props.subtitle || t('home.hero.subtitle');
  const ctaPrimary = props.ctaPrimary || t('home.hero.primaryCta');
  const ctaSecondary = props.ctaSecondary || t('home.hero.secondaryCta');

  return (
    <section className="relative pt-32 pb-20 lg:pt-48 lg:pb-32 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="animate-fade-in">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold font-headline text-foreground leading-tight mb-6">
              {content.highlight && title.includes(content.highlight) ? (
                title.split(content.highlight).map((part, index, parts) => (
                  <span key={index}>
                    {part}
                    {index < parts.length - 1 ? (
                      <span className="text-primary">{content.highlight}</span>
                    ) : null}
                  </span>
                ))
              ) : (
                title
              )}
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-10 leading-relaxed max-w-xl">
              {subtitle}
            </p>
            <div className="flex flex-wrap gap-4">
              <Button asChild size="lg" className="rounded-full px-8 py-6 text-lg">
                <Link href="#products">{ctaPrimary}</Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="rounded-full px-8 py-6 text-lg border-primary text-primary hover:bg-primary/5"
              >
                <Link href="#contact">{ctaSecondary}</Link>
              </Button>
            </div>
          </div>
          <div className="relative animate-fade-in [animation-delay:200ms]">
            <div className="relative aspect-[4/3] rounded-3xl overflow-hidden shadow-2xl">
              <Image
                src="https://placehold.co/800x600/1a1a2e/ffffff?text=ZAWY"
                alt={content.imageAlt}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
                priority
              />
              <div className="absolute inset-0 bg-gradient-to-tr from-primary/20 to-transparent" aria-hidden="true" />
            </div>
            <div
              className="absolute -bottom-6 -end-6 w-32 h-32 bg-secondary/20 rounded-full blur-3xl -z-10"
              aria-hidden="true"
            />
            <div
              className="absolute -top-6 -start-6 w-48 h-48 bg-primary/10 rounded-full blur-3xl -z-10"
              aria-hidden="true"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
