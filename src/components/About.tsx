interface AboutProps {
  title?: string;
  heading?: string;
  description?: string;
}

const defaultHeading = 'نحن شركة تقنية ناشئة تركز على سد الفجوة في الأدوات التعليمية المساندة باللغة العربية.';

const defaultDescription = `تأسست "ذوي" برؤية واضحة: تطوير أدوات عملية ومتاحة للمستخدمين والمؤسسات في العالم العربي، بعيداً عن الحلول التقليدية أو المستوردة التي لا تلبي احتياجاتنا المحلية بشكل كامل.

نحن نؤمن بأن التكنولوجيا يجب أن تكون جسراً نحو التمكين، لذا نعمل على دمج الابتكار الهندسي مع الخبرة التربوية لتقديم حلول تغير حياة الأطفال وعائلاتهم.`;

export function About({ title, heading, description }: AboutProps) {
  return (
    <section id="about" className="scroll-mt-24 py-24 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-sm font-semibold text-primary tracking-wider uppercase mb-3">{title || 'عن ذوي'}</h2>
          <p className="text-3xl md:text-4xl font-bold font-headline mb-8 text-foreground leading-snug">
            {heading || defaultHeading}
          </p>
          <div className="space-y-6 text-lg text-muted-foreground leading-relaxed">
            {(description || defaultDescription).split('\n\n').map((paragraph, idx) => (
              <p key={idx}>{paragraph}</p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
