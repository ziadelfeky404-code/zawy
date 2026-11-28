import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Home } from 'lucide-react';
import { translate } from '@/i18n';
import { getServerLocale } from '@/i18n/server';

export default async function NotFound() {
  const locale = await getServerLocale();

  return (
    <main id="main-content" className="min-h-screen flex items-center justify-center px-4">
      <div className="text-center">
        <span aria-hidden="true" className="block text-9xl font-bold text-primary">
          404
        </span>
        <h1 className="text-2xl font-bold mt-4 mb-2">
          {translate(locale, 'error.notFound.title')}
        </h1>
        <p className="text-muted-foreground mb-8">
          {translate(locale, 'error.notFound.description')}
        </p>
        <Button asChild className="rounded-full">
          <Link href="/">
            <Home className="w-4 h-4 me-2" aria-hidden="true" />
            {translate(locale, 'error.notFound.backHome')}
          </Link>
        </Button>
      </div>
    </main>
  );
}
