import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { translate, type TranslationKey } from '@/i18n';
import { getServerLocale } from '@/i18n/server';

const paragraphs: TranslationKey[] = [
  'legal.privacy.p1',
  'legal.privacy.p2',
  'legal.privacy.p3',
  'legal.privacy.p4',
];

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getServerLocale();
  return {
    title: translate(locale, 'legal.privacy.title'),
    description: translate(locale, 'legal.privacy.description'),
  };
}

export default async function PrivacyPage() {
  const locale = await getServerLocale();

  return (
    <main id="main-content" className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-32">
        <h1 className="text-3xl md:text-4xl font-bold font-headline mb-8">
          {translate(locale, 'legal.privacy.title')}
        </h1>
        <div className="space-y-6 text-muted-foreground leading-relaxed">
          {paragraphs.map((key) => (
            <p key={key}>{translate(locale, key)}</p>
          ))}
        </div>
        <Button asChild className="mt-10 rounded-full px-8">
          <Link href="/#contact">{translate(locale, 'legal.privacy.cta')}</Link>
        </Button>
      </div>
    </main>
  );
}
