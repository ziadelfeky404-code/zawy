-- ==============================================================================
-- Database Schema for ذوي Startup Website
-- Run once in the Supabase SQL editor. Re-running is safe for schema/policies
-- and uses ON CONFLICT for seed rows.
-- ==============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==============================================================================
-- ENUMS (idempotent)
-- ==============================================================================

DO $$ BEGIN
  CREATE TYPE product_status AS ENUM ('concept', 'prototype', 'pilot', 'coming_soon', 'published');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE message_status AS ENUM ('new', 'read', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE pilot_status AS ENUM ('new', 'contacted', 'approved', 'rejected', 'completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ==============================================================================
-- TABLES
-- ==============================================================================

CREATE TABLE IF NOT EXISTS site_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key VARCHAR(255) UNIQUE NOT NULL,
  value TEXT,
  description VARCHAR(500),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS homepage_sections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  section_key VARCHAR(100) UNIQUE NOT NULL,
  title VARCHAR(500),
  subtitle TEXT,
  content JSONB,
  is_published BOOLEAN DEFAULT true,
  display_order INT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL,
  slug VARCHAR(255) UNIQUE NOT NULL,
  short_description TEXT,
  description TEXT,
  image_url TEXT,
  icon_name VARCHAR(100),
  details JSONB,
  note TEXT,
  status product_status DEFAULT 'coming_soon',
  cta_text VARCHAR(255),
  cta_link VARCHAR(500),
  display_order INT DEFAULT 0,
  is_published BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vision_mission (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type VARCHAR(50) CHECK (type IN ('vision', 'mission', 'values')),
  title VARCHAR(500) NOT NULL,
  content TEXT NOT NULL,
  display_order INT DEFAULT 0,
  is_published BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (type, title)
);

CREATE TABLE IF NOT EXISTS why_us_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  icon_name VARCHAR(100),
  display_order INT DEFAULT 0,
  is_published BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS who_we_serve (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(255) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  icon_name VARCHAR(100),
  display_order INT DEFAULT 0,
  is_published BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pilot_program (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(500),
  subtitle TEXT,
  description TEXT,
  cta_text VARCHAR(255),
  cta_link VARCHAR(500),
  is_published BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contact_info (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type VARCHAR(100) NOT NULL UNIQUE,
  value VARCHAR(500) NOT NULL,
  label VARCHAR(255),
  display_order INT DEFAULT 0,
  is_published BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  inquiry_type VARCHAR(100),
  message TEXT NOT NULL,
  status message_status DEFAULT 'new',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pilot_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  organization_name VARCHAR(255) NOT NULL,
  contact_person VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  description TEXT,
  status pilot_status DEFAULT 'new',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS media_assets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  file_name VARCHAR(255) NOT NULL,
  file_path TEXT NOT NULL,
  file_type VARCHAR(100),
  file_size BIGINT,
  mime_type VARCHAR(100),
  alt_text VARCHAR(500),
  caption VARCHAR(500),
  is_public BOOLEAN DEFAULT false,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name VARCHAR(255),
  role VARCHAR(50) DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ==============================================================================
-- HELPER: admin check (SECURITY DEFINER avoids recursion on admin_profiles RLS)
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_profiles
    WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
  );
$$;

-- ==============================================================================
-- RLS
-- ==============================================================================

ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE homepage_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE vision_mission ENABLE ROW LEVEL SECURITY;
ALTER TABLE why_us_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE who_we_serve ENABLE ROW LEVEL SECURITY;
ALTER TABLE pilot_program ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_info ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE pilot_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_profiles ENABLE ROW LEVEL SECURITY;

-- Public read of published content
DROP POLICY IF EXISTS "Public can read site_settings" ON site_settings;
CREATE POLICY "Public can read site_settings" ON site_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can read homepage_sections" ON homepage_sections;
CREATE POLICY "Public can read homepage_sections" ON homepage_sections FOR SELECT USING (is_published = true);

DROP POLICY IF EXISTS "Public can read products" ON products;
CREATE POLICY "Public can read products" ON products FOR SELECT USING (is_published = true);

DROP POLICY IF EXISTS "Public can read vision_mission" ON vision_mission;
CREATE POLICY "Public can read vision_mission" ON vision_mission FOR SELECT USING (is_published = true);

DROP POLICY IF EXISTS "Public can read why_us_items" ON why_us_items;
CREATE POLICY "Public can read why_us_items" ON why_us_items FOR SELECT USING (is_published = true);

DROP POLICY IF EXISTS "Public can read who_we_serve" ON who_we_serve;
CREATE POLICY "Public can read who_we_serve" ON who_we_serve FOR SELECT USING (is_published = true);

DROP POLICY IF EXISTS "Public can read pilot_program" ON pilot_program;
CREATE POLICY "Public can read pilot_program" ON pilot_program FOR SELECT USING (is_published = true);

DROP POLICY IF EXISTS "Public can read contact_info" ON contact_info;
CREATE POLICY "Public can read contact_info" ON contact_info FOR SELECT USING (is_published = true);

-- Admin write access to CMS tables
DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'site_settings', 'homepage_sections', 'products', 'vision_mission',
    'why_us_items', 'who_we_serve', 'pilot_program', 'contact_info'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'Admin can insert ' || t, t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'Admin can update ' || t, t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'Admin can delete ' || t, t);
    EXECUTE format('CREATE POLICY %I ON %I FOR INSERT TO authenticated WITH CHECK (public.is_admin())', 'Admin can insert ' || t, t);
    EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin())', 'Admin can update ' || t, t);
    EXECUTE format('CREATE POLICY %I ON %I FOR DELETE TO authenticated USING (public.is_admin())', 'Admin can delete ' || t, t);
  END LOOP;
END $$;

-- Public form submissions: anyone may insert; only admins may read/update
DROP POLICY IF EXISTS "Anyone can create contact_messages" ON contact_messages;
CREATE POLICY "Anyone can create contact_messages" ON contact_messages FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Admin can read contact_messages" ON contact_messages;
CREATE POLICY "Admin can read contact_messages" ON contact_messages FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admin can update contact_messages" ON contact_messages;
CREATE POLICY "Admin can update contact_messages" ON contact_messages FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Anyone can create pilot_requests" ON pilot_requests;
CREATE POLICY "Anyone can create pilot_requests" ON pilot_requests FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Admin can read pilot_requests" ON pilot_requests;
CREATE POLICY "Admin can read pilot_requests" ON pilot_requests FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admin can update pilot_requests" ON pilot_requests;
CREATE POLICY "Admin can update pilot_requests" ON pilot_requests FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Admin profiles
DROP POLICY IF EXISTS "Users can read own profile" ON admin_profiles;
CREATE POLICY "Users can read own profile" ON admin_profiles FOR SELECT USING (id = auth.uid());

DROP POLICY IF EXISTS "Users can update own profile" ON admin_profiles;
CREATE POLICY "Users can update own profile" ON admin_profiles FOR UPDATE USING (id = auth.uid());

-- Media assets: admin-managed
DROP POLICY IF EXISTS "Admin can read media_assets" ON media_assets;
CREATE POLICY "Admin can read media_assets" ON media_assets FOR SELECT TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "Admin can insert media_assets" ON media_assets;
CREATE POLICY "Admin can insert media_assets" ON media_assets FOR INSERT TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin can update media_assets" ON media_assets;
CREATE POLICY "Admin can update media_assets" ON media_assets FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin can delete media_assets" ON media_assets;
CREATE POLICY "Admin can delete media_assets" ON media_assets FOR DELETE TO authenticated USING (public.is_admin());

-- ==============================================================================
-- SEED DATA
-- After creating the admin user in Supabase Auth -> Users, run this once with
-- the admin's real email (it grants full admin access, including RLS writes):
-- INSERT INTO admin_profiles (id, full_name, role)
-- SELECT id, 'المدير', 'super_admin' FROM auth.users WHERE email = 'admin@example.com'
-- ON CONFLICT (id) DO UPDATE SET role = 'super_admin';
-- Without this row the admin UI will redirect to /admin/signin and CMS writes
-- will be rejected by RLS, even after a successful login.
-- ==============================================================================

INSERT INTO site_settings (key, value, description) VALUES
  ('site_name', 'ذوي', 'اسم الموقع'),
  ('site_description', 'تقنيات تعليمية ومساندة مبتكرة لذوي الاحتياجات الخاصة', 'وصف الموقع'),
  ('site_email', 'hello@thawi.tech', 'البريد الإلكتروني'),
  ('site_phone', '+966 12 345 6789', 'رقم الهاتف'),
  ('site_address', 'المملكة العربية السعودية، الرياض', 'العنوان')
ON CONFLICT (key) DO NOTHING;

INSERT INTO homepage_sections (section_key, title, subtitle, content, is_published, display_order) VALUES
  ('hero', 'تقنيات تعليمية ومساندة لذوي الاحتياجات الخاصة', 'نبني أدوات ذكية ومبتكرة تساعد على القراءة والكتابة والتقييم بدقة أكبر، لتمكين كل طفل من الوصول إلى كامل إمكاناته التعليمية.', '{"cta_primary": "تعرّف على حلولنا", "cta_secondary": "تواصل معنا"}', true, 1),
  ('about', 'نحن شركة تقنية ناشئة تركز على سد الفجوة في الأدوات التعليمية المساندة باللغة العربية.', 'عن ذوي', '{"description": "تأسست \"ذوي\" برؤية واضحة: تطوير أدوات عملية ومتاحة للمستخدمين والمؤسسات في العالم العربي، بعيداً عن الحلول التقليدية أو المستوردة التي لا تلبي احتياجاتنا المحلية بشكل كامل.\n\nنحن نؤمن بأن التكنولوجيا يجب أن تكون جسراً نحو التمكين، لذا نعمل على دمج الابتكار الهندسي مع الخبرة التربوية لتقديم حلول تغير حياة الأطفال وعائلاتهم."}', true, 2)
ON CONFLICT (section_key) DO NOTHING;

INSERT INTO products (title, slug, short_description, description, details, note, status, cta_text, cta_link, display_order, is_published) VALUES
  ('ذوي Read', 'zowi-read', 'جهاز تعليمي تفاعلي يعتمد على لغة برايل وتقنية RFID لتعليم القراءة للأطفال المكفوفين.', 'جهاز تعليمي تفاعلي يعتمد على لغة برايل وتقنية RFID لتعليم القراءة للأطفال المكفوفين.', '["تعلم باللمس والصوت", "قراءة برايل في المراحل المبكرة", "مناسب للمنازل والمدارس والمراكز"]', NULL, 'prototype', 'اكتشف المزيد', '/products/zowi-read', 1, true),
  ('ذوي Write', 'zowi-write', 'لوحة تدريب على كتابة برايل تساعد الأطفال على إتقان مهارات الكتابة بدقة وسرعة.', 'لوحة تدريب على كتابة برايل تساعد الأطفال على إتقان مهارات الكتابة بدقة وسرعة.', '["تدريب مكثف على الكتابة", "دقة وسرعة عالية", "أداة اقتصادية وسهلة الوصول"]', NULL, 'prototype', 'اكتشف المزيد', '/products/zowi-write', 2, true),
  ('ذوي Assess', 'zowi-assess', 'أداة مساندة للأخصائيين تستخدم الأنشطة التفاعلية وتحليل الذكاء الاصطناعي لإجراء تقييمات أولية.', 'أداة مساندة للأخصائيين تستخدم الأنشطة التفاعلية وتحليل الذكاء الاصطناعي لإجراء تقييمات أولية.', '["دعم الأخصائي بالذكاء الاصطناعي", "تقييمات أولية فعالة", "تقارير تحليلية دقيقة"]', 'ملاحظة: الذكاء الاصطناعي يساند الأخصائي ولا يشخص بشكل مستقل.', 'pilot', 'اكتشف المزيد', '/products/zowi-assess', 3, true)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO vision_mission (type, title, content, display_order, is_published) VALUES
  ('vision', 'رؤيتنا', '"أن نصبح الشركة العربية الرائدة في مجال التقنيات المساندة لتحقيق الدمج التعليمي والتعلم الميسر للجميع."', 1, true),
  ('mission', 'رسالتنا', 'تطوير أدوات تقنية مبتكرة ومساعدة للأشخاص ذوي الاحتياجات الخاصة في العالم العربي، مع التركيز على الجودة والإتاحة.', 2, true)
ON CONFLICT (type, title) DO NOTHING;

INSERT INTO why_us_items (title, description, icon_name, display_order, is_published) VALUES
  ('نقص الأدوات العربية', 'نعالج الفجوة الكبيرة في توفر الأدوات المساندة المصممة خصيصاً للغة العربية.', 'globe', 1, true),
  ('تكلفة اقتصادية', 'نوفر بدائل محلية عالية الجودة بتكلفة أقل بكثير من المنتجات المستوردة.', 'dollar-sign', 2, true),
  ('دعم تعليمي متكامل', 'حلولنا تغطي جوانب القراءة والكتابة والتقييم في حزمة تقنية واحدة.', 'layers', 3, true),
  ('سهولة الاستخدام', 'تصاميمنا تركز على المستخدم النهائي لتكون سهلة الاستخدام في البيت والمدرسة.', 'check', 4, true)
ON CONFLICT (title) DO NOTHING;

INSERT INTO who_we_serve (title, description, icon_name, display_order, is_published) VALUES
  ('الأطفال', 'الأطفال ذوو الاحتياجات التعليمية الخاصة', 'child', 1, true),
  ('العائلات', 'أسر الأطفال الذين يحتاجون دعماً تعليمياً', 'users', 2, true),
  ('المدارس', 'المدارس العامة والخاصة', 'school', 3, true),
  ('مراكز التربية الخاصة', 'مراكز التأهيل والتدريب المتخصصة', 'building', 4, true),
  ('الأخصائيين النفسيين', 'الأخصائيون والتربويون المتخصصون', 'stethoscope', 5, true)
ON CONFLICT (title) DO NOTHING;

INSERT INTO pilot_program (title, subtitle, description, cta_text, cta_link, is_published)
SELECT 'البرامج التجريبية', 'ساهم في تشكيل مستقبل التعليم المساند', 'نفتح المجال حالياً للمدارس والمراكز المتخصصة للانضمام إلى برامجنا التجريبية. كونوا من الأوائل الذين يختبرون حلولنا ويساهمون في تطويرها لتناسب احتياجات طلابهم.', 'قدم طلب الانضمام', '#pilot', true
WHERE NOT EXISTS (SELECT 1 FROM pilot_program);

INSERT INTO contact_info (type, value, label, display_order, is_published) VALUES
  ('email', 'hello@thawi.tech', 'البريد الإلكتروني', 1, true),
  ('phone', '+966 12 345 6789', 'رقم الهاتف', 2, true),
  ('address', 'المملكة العربية السعودية، الرياض', 'الموقع', 3, true)
ON CONFLICT (type) DO NOTHING;

COMMIT;

-- Rollback note:
--   This baseline establishes the original schema and seed data. Do not roll
--   it back on a live project; use a forward fix migration instead.
