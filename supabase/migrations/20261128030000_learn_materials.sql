-- ZAWY-026 — LEARN learning materials: private storage bucket, signed upload
-- metadata, content assets and an upload scan queue.

BEGIN;

-- -----------------------------------------------------------------------------
-- Storage bucket
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'learn-materials',
  'learn-materials',
  false,
  52428800,
  ARRAY[
    'text/plain', 'text/markdown', 'application/pdf',
    'image/png', 'image/jpeg', 'image/webp',
    'video/mp4', 'video/webm', 'audio/mpeg', 'audio/mp4',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]::text[]
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.content_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  lesson_id UUID REFERENCES public.lessons(id) ON DELETE SET NULL,
  file_name TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL CHECK (file_size > 0),
  alt_text TEXT,
  caption TEXT,
  captions_ref TEXT,
  transcript_ref TEXT,
  accessibility_metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  scan_status TEXT NOT NULL DEFAULT 'queued'
    CHECK (scan_status IN ('queued', 'clean', 'flagged', 'failed')),
  uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (storage_path)
);

CREATE TABLE IF NOT EXISTS public.content_scan_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id UUID NOT NULL REFERENCES public.content_assets(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'scanning', 'clean', 'flagged', 'failed')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  queued_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS content_assets_tenant_lesson_idx
  ON public.content_assets (tenant_id, lesson_id);
CREATE INDEX IF NOT EXISTS content_scan_queue_status_idx
  ON public.content_scan_queue (status, queued_at);

DO $$
DECLARE
  target_table TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY['content_assets']
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS trg_set_updated_at ON public.%I', target_table
    );
    EXECUTE format(
      'CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', target_table
    );
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- Storage path helpers
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.storage_object_tenant(object_name TEXT)
RETURNS UUID
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN split_part(object_name, '/', 1) ~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
    THEN split_part(object_name, '/', 1)::UUID
    ELSE NULL
  END;
$$;

REVOKE ALL ON FUNCTION public.storage_object_tenant(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.storage_object_tenant(TEXT) TO authenticated;

-- -----------------------------------------------------------------------------
-- Permissions
-- -----------------------------------------------------------------------------
INSERT INTO public.permissions (code, module, description) VALUES
  ('content:read', 'CONTENT', 'Read learning content and metadata'),
  ('content:write', 'CONTENT', 'Upload learning content')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('owner', 'org_admin', 'teacher')
   AND p.code IN ('content:read', 'content:write')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('student', 'parent', 'specialist')
   AND p.code = 'content:read'
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- RLS: metadata tables
-- -----------------------------------------------------------------------------
ALTER TABLE public.content_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_scan_queue ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.content_assets FROM anon;
REVOKE ALL ON public.content_scan_queue FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_assets TO authenticated;
GRANT SELECT ON public.content_scan_queue TO authenticated;

DROP POLICY IF EXISTS "Authorized users can read content assets" ON public.content_assets;
CREATE POLICY "Authorized users can read content assets" ON public.content_assets
  FOR SELECT TO authenticated
  USING (
    public.is_platform_admin() OR
    public.has_tenant_permission(tenant_id, 'content:read')
  );

DROP POLICY IF EXISTS "Content writers can manage content assets" ON public.content_assets;
CREATE POLICY "Content writers can manage content assets" ON public.content_assets
  FOR ALL TO authenticated
  USING (
    public.is_platform_admin() OR
    public.has_tenant_permission(tenant_id, 'content:write')
  )
  WITH CHECK (
    public.is_platform_admin() OR
    public.has_tenant_permission(tenant_id, 'content:write')
  );

DROP POLICY IF EXISTS "Authorized users can read scan queue" ON public.content_scan_queue;
CREATE POLICY "Authorized users can read scan queue" ON public.content_scan_queue
  FOR SELECT TO authenticated
  USING (
    public.is_platform_admin() OR
    public.has_tenant_permission(tenant_id, 'content:write')
  );

-- -----------------------------------------------------------------------------
-- RLS: private storage objects. Paths are tenant/uuid/assetid-filename.
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Tenant members can read learning materials" ON storage.objects;
CREATE POLICY "Tenant members can read learning materials" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'learn-materials' AND
    (
      public.is_platform_admin() OR
      public.has_tenant_membership(public.storage_object_tenant(name))
    )
  );

DROP POLICY IF EXISTS "Content writers can upload learning materials" ON storage.objects;
CREATE POLICY "Content writers can upload learning materials" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'learn-materials' AND
    (
      public.is_platform_admin() OR
      public.has_tenant_permission(public.storage_object_tenant(name), 'content:write')
    )
  );

DROP POLICY IF EXISTS "Content writers can update learning materials" ON storage.objects;
CREATE POLICY "Content writers can update learning materials" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'learn-materials' AND
    (
      public.is_platform_admin() OR
      public.has_tenant_permission(public.storage_object_tenant(name), 'content:write')
    )
  )
  WITH CHECK (
    bucket_id = 'learn-materials' AND
    (
      public.is_platform_admin() OR
      public.has_tenant_permission(public.storage_object_tenant(name), 'content:write')
    )
  );

DROP POLICY IF EXISTS "Content writers can delete learning materials" ON storage.objects;
CREATE POLICY "Content writers can delete learning materials" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'learn-materials' AND
    (
      public.is_platform_admin() OR
      public.has_tenant_permission(public.storage_object_tenant(name), 'content:write')
    )
  );

-- -----------------------------------------------------------------------------
-- Atomic asset + scan queue creation
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_content_asset_record(
  p_tenant UUID,
  p_lesson UUID,
  p_file_name TEXT,
  p_storage_path TEXT,
  p_mime_type TEXT,
  p_file_size INTEGER,
  p_alt_text TEXT,
  p_caption TEXT,
  p_captions_ref TEXT,
  p_transcript_ref TEXT,
  p_metadata JSONB,
  p_uploaded_by UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_asset_id UUID;
BEGIN
  IF NOT (
    public.is_platform_admin() OR
    public.has_tenant_permission(p_tenant, 'content:write')
  ) THEN
    RAISE EXCEPTION 'content write forbidden';
  END IF;

  INSERT INTO public.content_assets (
    tenant_id, lesson_id, file_name, storage_path, mime_type, file_size,
    alt_text, caption, captions_ref, transcript_ref, accessibility_metadata,
    uploaded_by
  ) VALUES (
    p_tenant, p_lesson, p_file_name, p_storage_path, p_mime_type, p_file_size,
    p_alt_text, p_caption, p_captions_ref, p_transcript_ref, p_metadata,
    p_uploaded_by
  ) RETURNING id INTO v_asset_id;

  INSERT INTO public.content_scan_queue (asset_id, tenant_id)
  VALUES (v_asset_id, p_tenant);

  RETURN v_asset_id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_content_asset_record(
  UUID, UUID, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT, JSONB, UUID
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_content_asset_record(
  UUID, UUID, TEXT, TEXT, TEXT, INTEGER, TEXT, TEXT, TEXT, TEXT, JSONB, UUID
) TO authenticated;

COMMIT;

-- Rollback note:
--   Drop storage policies, content tables and bucket only after confirming no
--   learning material is still referenced by lessons or submissions.
