import type { Metadata } from 'next';
import { IBM_Plex_Sans_Arabic, Inter } from 'next/font/google';
import './globals.css';
import { getServerLocale } from '@/i18n/server';
import { translate } from '@/i18n';
import { I18nProvider } from '@/components/i18n-provider';
import { AccessibilityProvider } from '@/components/accessibility-provider';

const applyStoredPreferences = `
(function(){try{
  var raw=localStorage.getItem('zawy.accessibility');
  var p=raw?JSON.parse(raw):null;
  var root=document.documentElement;
  root.dataset.textSize=p&&p.textSize==='large'?'large':'normal';
  root.dataset.contrast=p&&p.highContrast===true?'high':'normal';
  root.dataset.reducedMotion=p&&p.reducedMotion===true?'true':'false';
}catch(e){}})();
`;

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-plex',
  display: 'swap',
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://zawy-six.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: translate('ar', 'home.title'),
    template: `%s | ${translate('ar', 'brand.name')}`,
  },
  description: translate('ar', 'home.description'),
  keywords: translate('ar', 'meta.keywords').split(','),
  authors: [{ name: translate('ar', 'brand.name') }],
  creator: translate('ar', 'brand.name'),
  publisher: translate('ar', 'brand.name'),
  alternates: {
    languages: {
      ar: '/?lang=ar',
      en: '/?lang=en',
    },
  },
  openGraph: {
    type: 'website',
    locale: 'ar_SA',
    url: siteUrl,
    siteName: translate('ar', 'brand.name'),
    title: translate('ar', 'home.title'),
    description: translate('ar', 'home.description'),
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: translate('ar', 'brand.tagline'),
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: translate('ar', 'home.title'),
    description: translate('ar', 'home.description'),
    images: ['/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getServerLocale();
  const dir = locale === 'ar' ? 'rtl' : 'ltr';

  return (
    <html lang={locale} dir={dir}>
      <I18nProvider locale={locale}>
        <body
          className={`${inter.variable} ${plexArabic.variable} font-body antialiased selection:bg-accent/30`}
        >
          <script dangerouslySetInnerHTML={{ __html: applyStoredPreferences }} />
          <AccessibilityProvider>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:top-4 focus:ms-4 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
            >
              {translate(locale, 'common.skipToContent')}
            </a>
            {children}
          </AccessibilityProvider>
        </body>
      </I18nProvider>
    </html>
  );
}
