import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'شروط الاستخدام',
  description: 'الشروط العامة لاستخدام موقع ذوي ومحتوياته.',
};

export default function TermsPage() {
  return (
    <main id="main-content" className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-32">
        <h1 className="text-3xl md:text-4xl font-bold font-headline mb-8">شروط الاستخدام</h1>
        <div className="space-y-6 text-muted-foreground leading-relaxed">
          <p>باستخدامك موقع &quot;ذوي&quot;، فإنك توافق على الاطلاع على المحتوى للأغراض المعلوماتية العامة، وعلى عدم استخدامه في أغراض غير قانونية أو مخالفة للقيم المجتمعية.</p>
          <p>المعلومات المعروضة عن المنتجات والبرامج التجريبية قد تتغير، ولا تُعد التزاماً تعاقدياً قبل التواصل الرسمي معنا.</p>
          <p>الذكاء الاصطناعي في منتج &quot;ذوي Assess&quot; أداة مساندة للأخصائيين ولا يُستخدم للتشخيص الطبي المستقل.</p>
          <p>لا يجوز نسخ المحتوى أو الشعار أو استخدام الأسماء التجارية دون إذن كتابي مسبق.</p>
        </div>
        <Button asChild className="mt-10 rounded-full px-8">
          <Link href="/#contact">لديك استفسار؟</Link>
        </Button>
      </div>
    </main>
  );
}
