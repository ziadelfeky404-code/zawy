'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft } from 'lucide-react';
import type { Product } from '@/types/supabase';
import { useI18n } from '@/components/i18n-provider';
import { getDefaultContent } from '@/i18n/default-content';

interface ProductsProps {
  products?: Product[];
}

function productHref(product: Product): string {
  const link = product.cta_link?.trim();
  if (
    link &&
    link !== '#products' &&
    (link.startsWith('/') || link.startsWith('#') || link.startsWith('http'))
  ) {
    return link;
  }
  return `/products/${product.slug}`;
}

export function Products({ products }: ProductsProps) {
  const { locale } = useI18n();
  const content = getDefaultContent(locale).products;
  const visibleProducts = products && products.length > 0 ? products : content.items();

  return (
    <section id="products" className="scroll-mt-24 py-24 bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold font-headline mb-4">{content.title}</h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">{content.intro}</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {visibleProducts.map((product) => (
            <Card
              key={product.id}
              className="overflow-hidden border-none shadow-lg hover:shadow-xl transition-shadow flex flex-col group"
            >
              <div className="relative h-56 overflow-hidden bg-gradient-to-br from-primary/10 to-secondary/10">
                {product.image_url ? (
                  <Image
                    src={product.image_url}
                    alt={product.title}
                    fill
                    unoptimized
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-4xl font-bold text-primary/20">{product.title}</span>
                  </div>
                )}
              </div>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-2xl font-bold text-primary" lang={locale}>
                    {product.title}
                  </CardTitle>
                  <span className="text-xs px-2 py-1 bg-primary/10 text-primary rounded-full whitespace-nowrap">
                    {product.status ? content.statusLabel(product.status) : '-'}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col">
                <p className="text-muted-foreground mb-6 leading-relaxed">
                  {product.short_description || product.description}
                </p>
                {product.details && product.details.length > 0 && (
                  <ul className="space-y-3 mb-8">
                    {product.details.map((detail, index) => (
                      <li key={index} className="flex items-center gap-2 text-sm text-foreground/80">
                        <span className="w-1.5 h-1.5 rounded-full bg-secondary shrink-0" aria-hidden="true" />
                        {detail}
                      </li>
                    ))}
                  </ul>
                )}
                {product.note && (
                  <p className="text-xs text-muted-foreground italic mb-6">{product.note}</p>
                )}
                <div className="mt-auto">
                  <Button
                    asChild
                    variant="ghost"
                    className="p-0 hover:bg-transparent text-primary hover:text-primary/80 flex items-center gap-2 font-semibold"
                  >
                    <Link href={productHref(product)}>
                      {product.cta_text || content.discover}
                      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
