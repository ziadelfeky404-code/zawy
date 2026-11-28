import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { getAllProducts, getContactInfo } from '@/lib/website-data';
import { getDefaultContent } from '@/i18n/default-content';
import { translate, type Locale } from '@/i18n';
import { getServerLocale } from '@/i18n/server';
import type { Product } from '@/types/supabase';

export const revalidate = 60;

async function getProduct(slug: string, locale: Locale): Promise<Product | undefined> {
  const fromDb = await getAllProducts();
  const products = fromDb.length > 0 ? fromDb : getDefaultContent(locale).products.items();
  return products.find((product) => product.slug === slug);
}

export async function generateStaticParams() {
  return getDefaultContent('ar').products.items().map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await getServerLocale();
  const product = await getProduct(slug, locale);
  return {
    title: product?.title || translate(locale, 'nav.products'),
    description: product?.short_description || product?.description || undefined,
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const locale = await getServerLocale();
  const product = await getProduct(slug, locale);
  if (!product) notFound();

  const content = getDefaultContent(locale).products;
  const contactInfo = await getContactInfo();
  const email = contactInfo.find((item) => item.type === 'email')?.value;

  return (
    <main id="main-content" className="min-h-screen bg-background">
      <Navbar />
      <article className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-36 pb-24">
        <Link
          href="/#products"
          className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline mb-10"
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          {translate(locale, 'product.back')}
        </Link>

        <div className="grid lg:grid-cols-2 gap-12 items-start">
          <div className="relative aspect-[4/3] rounded-3xl overflow-hidden bg-gradient-to-br from-primary/10 to-secondary/10 shadow-lg">
            {product.image_url ? (
              <Image
                src={product.image_url}
                alt={product.title}
                fill
                unoptimized
                sizes="(max-width: 1024px) 100vw, 50vw"
                className="object-cover"
              />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-5xl font-bold text-primary/20" aria-hidden="true">
                  {product.title}
                </span>
              </div>
            )}
          </div>

          <div>
            <span className="inline-block text-xs px-3 py-1 bg-primary/10 text-primary rounded-full mb-4">
              {product.status ? content.statusLabel(product.status) : '-'}
            </span>
            <h1 className="text-4xl md:text-5xl font-bold font-headline mb-6" lang={locale}>
              {product.title}
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed mb-8">
              {product.description || product.short_description}
            </p>

            {product.details && product.details.length > 0 && (
              <ul className="space-y-3 mb-8">
                {product.details.map((detail, index) => (
                  <li key={index} className="flex items-center gap-2 text-foreground/90">
                    <span className="w-1.5 h-1.5 rounded-full bg-secondary shrink-0" aria-hidden="true" />
                    {detail}
                  </li>
                ))}
              </ul>
            )}

            {product.note && (
              <p className="text-sm text-muted-foreground italic mb-8">{product.note}</p>
            )}

            <div className="flex flex-wrap gap-4">
              <Button asChild className="rounded-full px-8 py-6">
                <Link href="/#contact">{translate(locale, 'product.requestInfo')}</Link>
              </Button>
              {email && (
                <Button asChild variant="outline" className="rounded-full px-8 py-6">
                  <a href={`mailto:${email}`} dir="ltr" lang="en">
                    {email}
                  </a>
                </Button>
              )}
            </div>
          </div>
        </div>
      </article>
      <Footer email={email} />
    </main>
  );
}
