import Image from 'next/image';
import Link from 'next/link';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getAllProducts, getContactInfo, type PublishedProductFilter } from '@/lib/website-data';
import type { ProductStatus } from '@/types/supabase';
import { getDefaultContent } from '@/i18n/default-content';
import { translate } from '@/i18n';
import { getServerLocale } from '@/i18n/server';

export const revalidate = 3600;

type PageProps = {
  searchParams: Promise<{ status?: string }>;
};

const STATUSES = ['concept', 'prototype', 'pilot', 'coming_soon', 'published'] as const;

export default async function ProductsPage({ searchParams }: PageProps) {
  const locale = await getServerLocale();
  const { status } = await searchParams;
  const activeStatus: PublishedProductFilter['status'] =
    status && (STATUSES as readonly string[]).includes(status) ? (status as ProductStatus) : undefined;
  const [cmsProducts, contactInfo] = await Promise.all([
    getAllProducts(activeStatus ? { status: activeStatus } : {}),
    getContactInfo(),
  ]);
  const content = getDefaultContent(locale).products;
  const products = cmsProducts.length > 0 ? cmsProducts : content.items();
  const filtered = activeStatus ? products.filter((item) => item.status === activeStatus) : products;
  const email = contactInfo.find((item) => item.type === 'email')?.value;
  const isKnownStatus = (value?: string): value is (typeof STATUSES)[number] =>
    Boolean(value && (STATUSES as readonly string[]).includes(value));

  return (
    <main id="main-content" className="min-h-screen bg-background">
      <Navbar />
      <div className="mx-auto max-w-6xl px-4 pb-24 pt-36">
        <header className="mb-10 space-y-3">
          <h1 className="text-4xl font-bold" lang={locale}>
            {translate(locale, 'products.page.title')}
          </h1>
          <p className="text-lg text-muted-foreground">{translate(locale, 'products.page.subtitle')}</p>
        </header>

        <form action="" method="get" className="mb-8 flex flex-wrap items-end gap-3">
          <div className="space-y-2">
            <label htmlFor="product-status" className="text-sm font-medium">
              {translate(locale, 'products.page.filterLabel')}
            </label>
            <Select name="status" defaultValue={activeStatus ?? 'all'}>
              <SelectTrigger id="product-status" className="w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{translate(locale, 'products.page.all')}</SelectItem>
                {STATUSES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {content.statusLabel(item)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" variant="outline">
            {translate(locale, 'common.next')}
          </Button>
        </form>

        {filtered.length === 0 ? (
          <p className="rounded-lg border bg-card p-6 text-muted-foreground">
            {translate(locale, 'products.page.empty')}
          </p>
        ) : (
          <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((product) => (
              <li key={product.id}>
                <Card className="h-full overflow-hidden">
                  {product.image_url && (
                    <div className="relative aspect-video">
                      <Image
                        src={product.image_url}
                        alt={product.title}
                        fill
                        unoptimized
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                      />
                    </div>
                  )}
                  <CardHeader>
                    <CardTitle className="text-xl">{product.title}</CardTitle>
                    {isKnownStatus(product.status ?? undefined) && (
                      <span className="w-fit rounded-full bg-primary/10 px-3 py-1 text-xs text-primary">
                        {content.statusLabel(product.status as string)}
                      </span>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      {product.short_description || product.description}
                    </p>
                    {product.details && product.details.length > 0 && (
                      <section aria-label={translate(locale, 'products.page.details')}>
                        <ul className="space-y-2 text-sm">
                          {product.details.map((detail, index) => (
                            <li key={index} className="flex gap-2">
                              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" aria-hidden="true" />
                              {detail}
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                    <Button asChild variant="outline" className="w-full">
                      <Link href={`/products/${product.slug}`}>{content.discover}</Link>
                    </Button>
                  </CardContent>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Footer email={email} />
    </main>
  );
}
