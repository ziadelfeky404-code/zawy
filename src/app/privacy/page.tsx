import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export const metadata: Metadata = {
  title: 'سياسة الخصوصية',
  description: 'كيف نجمع بيانات زوار موقع ذوي ونستخدمها لحمايتها.',
};

export default function PrivacyPage() {
  return (
    <main id="main-content" className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-32">
        <h1 className="text-3xl md:text-4xl font-bold font-headline mb-8">سياسة الخصوصية</h1>
        <div className="space-y-6 text-muted-foreground leading-relaxed">
          <p>نحن في &quot;ذوي&quot; نحترم خصوصيتك. عند استخدامك نموذج التواصل أو نموذج طلب الانضمام للبرامج التجريبية، نجمع البيانات التي تدخلها طوعاً مثل الاسم والبريد الإلكتروني ورقم الهاتف ونص الرسالة.</p>
          <p>تُستخدم هذه البيانات فقط للرد على استفساراتك ومتابعة طلباتك، ولا يتم مشاركتها مع أطراف ثالثة لأغراض تسويقية.</p>
          <p>يتم تخزين البيانات في قاعدة بيانات Supabase وفق إعدادات الوصول المعتمدة للمشروع. يمكنك طلب حذف بياناتك أو تصحيحها عبر التواصل معنا.</p>
          <p>قد يتم تحديث هذه السياسة عند تطوير الخدمة، وسنقوم بنشر التحديثات في هذه الصفحة.</p>
        </div>
        <Button asChild className="mt-10 rounded-full px-8">
          <Link href="/#contact">تواصل معنا بخصوص بياناتك</Link>
        </Button>
      </div>
    </main>
  );
}
