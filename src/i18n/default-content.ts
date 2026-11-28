/**
 * Localized fallback content used only when a CMS row is missing or unpublished.
 * Keeping these defaults beside the dictionaries means components never contain
 * hardcoded UI copy, while the CMS remains the source of truth when populated.
 */
import type { Locale } from './index';
import type {
  Product,
  VisionMission,
  WhoWeServeItem,
  WhyUsItem,
} from '@/types/supabase';

type Localized<T> = { ar: T; en: T };

function choose<T>(locale: Locale, value: Localized<T>): T {
  return value[locale];
}

const about = {
  eyebrow: { ar: 'عن ذوي', en: 'About ZAWY' },
  heading: {
    ar: 'نحن شركة تقنية ناشئة تركز على سد الفجوة في الأدوات التعليمية المساندة باللغة العربية.',
    en: 'We are a startup focused on closing the gap in Arabic assistive learning tools.',
  },
  description: {
    ar: `تأسست "ذوي" برؤية واضحة: تطوير أدوات عملية ومتاحة للمستخدمين والمؤسسات في العالم العربي، بعيداً عن الحلول التقليدية أو المستوردة التي لا تلبي احتياجاتنا المحلية بشكل كامل.

نحن نؤمن بأن التكنولوجيا يجب أن تكون جسراً نحو التمكين، لذا نعمل على دمج الابتكار الهندسي مع الخبرة التربوية لتقديم حلول تغير حياة الأطفال وعائلاتهم.`,
    en: `ZAWY was founded with a clear vision: practical, accessible tools for users and institutions across the Arab world, rather than imported solutions that do not fully meet local needs.

We believe technology should be a bridge to empowerment, so we combine engineering innovation with educational expertise to create tools that change the lives of children and their families.`,
  },
} satisfies Record<string, Localized<string>>;

const hero = {
  highlight: { ar: 'لذوي الاحتياجات الخاصة', en: 'with special needs' },
  imageAlt: { ar: 'ذوي — تقنيات تعليمية مساندة', en: 'ZAWY — assistive learning technologies' },
} satisfies Record<string, Localized<string>>;

const vision = {
  title: { ar: 'رؤيتنا', en: 'Our vision' },
  content: {
    ar: 'أن نصبح الشركة العربية الرائدة في مجال التقنيات المساندة لتحقيق الدمج التعليمي والتعلم الميسر للجميع.',
    en: 'To become the leading Arab company in assistive technologies, enabling inclusive education and accessible learning for everyone.',
  },
} satisfies Record<string, Localized<string>>;

const whyUs = {
  title: { ar: 'لماذا نبتكر في "ذوي"؟', en: 'Why we innovate at ZAWY' },
  intro: {
    ar: 'هناك حاجة ملحة في منطقتنا لحلول تقنية مساندة تواكب التطور العالمي ولكن بلمسة محلية ووعي كامل بمتطلبات اللغة والثقافة العربية.',
    en: 'Our region urgently needs assistive technology that keeps pace with global progress while respecting local language and culture.',
  },
  points: {
    ar: [
      'حلول عملية للمدارس والمراكز المتخصصة.',
      'دعم متواصل للعائلات لتسهيل عملية التعلم المنزلي.',
      'تكامل مع الخبراء لضمان دقة التقييمات وتطور الأطفال.',
    ],
    en: [
      'Practical solutions for schools and specialist centers.',
      'Ongoing support for families to make home learning easier.',
      'Collaboration with experts to keep assessments accurate and children progressing.',
    ],
  },
  items: {
    ar: [
      { title: 'نقص الأدوات العربية', description: 'نعالج الفجوة الكبيرة في توفر الأدوات المساندة المصممة خصيصاً للغة العربية.', icon_name: 'globe' },
      { title: 'تكلفة اقتصادية', description: 'نوفر بدائل محلية عالية الجودة بتكلفة أقل بكثير من المنتجات المستوردة.', icon_name: 'dollar-sign' },
      { title: 'دعم تعليمي متكامل', description: 'حلولنا تغطي جوانب القراءة والكتابة والتقييم في حزمة تقنية واحدة.', icon_name: 'layers' },
      { title: 'سهولة الاستخدام', description: 'تصاميمنا تركز على المستخدم النهائي لتكون سهلة الاستخدام في البيت والمدرسة.', icon_name: 'heart' },
    ],
    en: [
      { title: 'Scarce Arabic tools', description: 'We address the shortage of assistive tools designed specifically for Arabic.', icon_name: 'globe' },
      { title: 'Affordable by design', description: 'We offer high-quality local alternatives at far lower cost than imported products.', icon_name: 'dollar-sign' },
      { title: 'Integrated learning support', description: 'Our solutions cover reading, writing and assessment in one technology package.', icon_name: 'layers' },
      { title: 'Easy to use', description: 'Our designs focus on the end user at home and in the classroom.', icon_name: 'heart' },
    ],
  },
} satisfies {
  title: Localized<string>;
  intro: Localized<string>;
  points: Localized<string[]>;
  items: Localized<Array<{ title: string; description: string; icon_name: string }>>;
};

const whoWeServe = {
  title: { ar: 'لمن نصنع حلولنا؟', en: 'Who do we build for?' },
  items: {
    ar: [
      { title: 'الأطفال', description: 'الأطفال ذوو الاحتياجات التعليمية الخاصة', icon_name: 'child' },
      { title: 'العائلات', description: 'أسر الأطفال الذين يحتاجون دعماً تعليمياً', icon_name: 'users' },
      { title: 'المدارس', description: 'المدارس العامة والخاصة', icon_name: 'school' },
      { title: 'مراكز التربية الخاصة', description: 'مراكز التأهيل والتدريب المتخصصة', icon_name: 'building' },
      { title: 'الأخصائيون النفسيون', description: 'الأخصائيون والتربويون المتخصصون', icon_name: 'user-check' },
    ],
    en: [
      { title: 'Children', description: 'Children with special educational needs', icon_name: 'child' },
      { title: 'Families', description: 'Families of children who need learning support', icon_name: 'users' },
      { title: 'Schools', description: 'Public and private schools', icon_name: 'school' },
      { title: 'Special education centers', description: 'Specialist rehabilitation and training centers', icon_name: 'building' },
      { title: 'Specialists', description: 'Specialist psychologists and educators', icon_name: 'user-check' },
    ],
  },
} satisfies {
  title: Localized<string>;
  items: Localized<Array<{ title: string; description: string; icon_name: string }>>;
};

const products = {
  title: { ar: 'حلولنا الابتكارية', en: 'Our innovative solutions' },
  intro: {
    ar: 'أدوات مصممة بعناية لتلبية احتياجات الأطفال والأخصائيين والمؤسسات التعليمية.',
    en: 'Thoughtfully designed tools for children, specialists and educational institutions.',
  },
  discover: { ar: 'اكتشف المزيد', en: 'Discover more' },
  status: {
    concept: { ar: 'مفهوم', en: 'Concept' },
    prototype: { ar: 'نموذج أولي', en: 'Prototype' },
    pilot: { ar: 'تجريبي', en: 'Pilot' },
    coming_soon: { ar: 'قريباً', en: 'Coming soon' },
    published: { ar: 'منشور', en: 'Published' },
  },
  items: {
    ar: [
      {
        title: 'ذوي Read',
        description: 'تطبيق تعليمي تفاعلي يدعم لغة برايل لمساعدة الأطفال المكفوفين على تعلم القراءة.',
        details: ['تعلم باللمس والصوت', 'قراءة برايل في المراحل المبكرة', 'مناسب للمنازل والمدارس والمراكز'],
        note: null,
        status: 'prototype',
      },
      {
        title: 'ذوي Write',
        description: 'واجهة تدريب رقمية على كتابة برايل تساعد الأطفال على إتقان مهارات الكتابة بدقة وسرعة.',
        details: ['تدريب مكثف على الكتابة', 'دقة وسرعة عالية', 'أداة اقتصادية وسهلة الوصول'],
        note: null,
        status: 'prototype',
      },
      {
        title: 'ذوي Assess',
        description: 'أداة مساندة للأخصائيين تستخدم الأنشطة التفاعلية وتحليل الذكاء الاصطناعي لإجراء تقييمات أولية.',
        details: ['دعم الأخصائي بالذكاء الاصطناعي', 'تقييمات أولية فعالة', 'تقارير تحليلية دقيقة'],
        note: 'ملاحظة: الذكاء الاصطناعي يساند الأخصائي ولا يشخص بشكل مستقل.',
        status: 'pilot',
      },
    ],
    en: [
      {
        title: 'ZAWY Read',
        description: 'An interactive learning app supporting Braille to teach reading to blind children.',
        details: ['Learn through touch and sound', 'Early-stage Braille reading', 'Suitable for homes, schools and centers'],
        note: null,
        status: 'prototype',
      },
      {
        title: 'ZAWY Write',
        description: 'A digital Braille writing practice interface that helps children master writing accurately and quickly.',
        details: ['Focused writing practice', 'High accuracy and speed', 'Affordable and accessible'],
        note: null,
        status: 'prototype',
      },
      {
        title: 'ZAWY Assess',
        description: 'A specialist-support tool using interactive activities and AI analysis for initial assessments.',
        details: ['AI support for the specialist', 'Efficient initial assessments', 'Accurate analytical reports'],
        note: 'Note: AI supports the specialist and does not diagnose independently.',
        status: 'pilot',
      },
    ],
  },
} satisfies {
  title: Localized<string>;
  intro: Localized<string>;
  discover: Localized<string>;
  status: Record<string, Localized<string>>;
  items: Localized<
    Array<{
      title: string;
      description: string;
      details: string[];
      note: string | null;
      status: 'prototype' | 'pilot';
    }>
  >;
};

const contact = {
  intro: {
    ar: 'سواء كنت شريكاً محتملاً، مستثمراً، أو عائلة مهتمة بمنتجاتنا، يسعدنا سماع صوتك والإجابة على استفساراتك.',
    en: 'Whether you are a prospective partner, investor or a family interested in our products, we would love to hear from you.',
  },
} satisfies Record<string, Localized<string>>;

const pilot = {
  title: { ar: 'البرامج التجريبية', en: 'Pilot programs' },
  subtitle: { ar: 'ساهم في تشكيل مستقبل التعليم المساند', en: 'Help shape the future of assistive education' },
  description: {
    ar: 'نفتح المجال حالياً للمدارس والمراكز المتخصصة للانضمام إلى برامجنا التجريبية. كونوا من الأوائل الذين يختبرون حلولنا ويساهمون في تطويرها لتناسب احتياجات طلابهم.',
    en: 'Schools and specialist centers can now join our pilot programs. Be among the first to test our solutions and help shape them around your students’ needs.',
  },
  cta: { ar: 'قدم طلب الانضمام', en: 'Apply to join' },
} satisfies Record<string, Localized<string>>;

const footer = {
  description: {
    ar: 'شركة تقنية ناشئة متخصصة في تطوير الأدوات التعليمية المساندة باللغة العربية، نجمع بين الابتكار والشمولية لتمكين الجميع.',
    en: 'A startup specializing in Arabic assistive learning tools, combining innovation and inclusion to empower everyone.',
  },
} satisfies Record<string, Localized<string>>;

export function getDefaultContent(locale: Locale) {
  return {
    hero: {
      highlight: choose(locale, hero.highlight),
      imageAlt: choose(locale, hero.imageAlt),
    },
    about: {
      eyebrow: choose(locale, about.eyebrow),
      heading: choose(locale, about.heading),
      description: choose(locale, about.description),
    },
    vision: {
      item: (type: 'vision' | 'mission' = 'vision'): VisionMission => ({
        id: type,
        type,
        title: choose(locale, vision.title),
        content: choose(locale, vision.content),
        display_order: 1,
        is_published: true,
        created_at: '',
        updated_at: '',
      }),
    },
    whyUs: {
      title: choose(locale, whyUs.title),
      intro: choose(locale, whyUs.intro),
      points: choose(locale, whyUs.points),
      items: (): WhyUsItem[] =>
        choose(locale, whyUs.items).map((item, index) => ({
          ...item,
          id: String(index + 1),
          display_order: index + 1,
          is_published: true,
          created_at: '',
          updated_at: '',
        })),
    },
    whoWeServe: {
      title: choose(locale, whoWeServe.title),
      items: (): WhoWeServeItem[] =>
        choose(locale, whoWeServe.items).map((item, index) => ({
          ...item,
          id: String(index + 1),
          display_order: index + 1,
          is_published: true,
          created_at: '',
          updated_at: '',
        })),
    },
    products: {
      title: choose(locale, products.title),
      intro: choose(locale, products.intro),
      discover: choose(locale, products.discover),
      statusLabel: (status: string): string => {
        const labels: Record<string, string> = {
          concept: choose(locale, products.status.concept),
          prototype: choose(locale, products.status.prototype),
          pilot: choose(locale, products.status.pilot),
          coming_soon: choose(locale, products.status.coming_soon),
          published: choose(locale, products.status.published),
        };
        return labels[status] ?? status;
      },
      items: (): Product[] =>
        choose(locale, products.items).map((item, index) => ({
          id: String(index + 1),
          title: item.title,
          slug: `zowi-${['read', 'write', 'assess'][index] ?? index}`,
          short_description: item.description,
          description: item.description,
          image_url: null,
          icon_name: null,
          details: item.details,
          note: item.note,
          status: item.status,
          cta_text: choose(locale, products.discover),
          cta_link: `/products/zowi-${['read', 'write', 'assess'][index] ?? index}`,
          display_order: index + 1,
          is_published: true,
          created_at: '',
          updated_at: '',
        })),
    },
    contact: { intro: choose(locale, contact.intro) },
    pilot: {
      title: choose(locale, pilot.title),
      subtitle: choose(locale, pilot.subtitle),
      description: choose(locale, pilot.description),
      cta: choose(locale, pilot.cta),
    },
    footer: { description: choose(locale, footer.description) },
  };
}

export type DefaultContent = ReturnType<typeof getDefaultContent>;
