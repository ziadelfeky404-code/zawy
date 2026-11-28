-- ZAWY-041 — in-app notifications, scoped announcements and a delivery ledger
-- for the optional mail fallback adapter.

BEGIN;

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL
    CHECK (notification_type IN ('announcement', 'message', 'system')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  data JSONB NOT NULL DEFAULT '{}'::JSONB,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  audience_type TEXT NOT NULL CHECK (audience_type IN ('tenant', 'class', 'course', 'users')),
  audience_id UUID,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.announcement_targets (
  announcement_id UUID NOT NULL REFERENCES public.announcements(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (announcement_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.notification_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  notification_id UUID REFERENCES public.notifications(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('in_app', 'email')),
  status TEXT NOT NULL CHECK (status IN ('delivered', 'skipped', 'failed')),
  provider TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notifications_user_created_idx
  ON public.notifications (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS announcements_tenant_status_idx
  ON public.announcements (tenant_id, status);
CREATE INDEX IF NOT EXISTS announcement_targets_user_idx
  ON public.announcement_targets (user_id);
CREATE INDEX IF NOT EXISTS notification_deliveries_notification_idx
  ON public.notification_deliveries (notification_id);

DROP TRIGGER IF EXISTS trg_set_updated_at ON public.announcements;
CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.announcements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.can_read_announcement(p_announcement UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.announcements a
     WHERE a.id = p_announcement
       AND (
         a.author_id = auth.uid() OR
         public.is_platform_admin() OR
         EXISTS (
           SELECT 1
             FROM public.announcement_targets t
            WHERE t.announcement_id = a.id AND t.user_id = auth.uid()
         )
       )
  );
$$;

INSERT INTO public.permissions (code, module, description) VALUES
  ('notification:read', 'CONNECT', 'Read own notifications'),
  ('announcement:write', 'CONNECT', 'Publish scoped announcements')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE p.code = 'notification:read'
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('owner', 'org_admin', 'teacher')
   AND p.code = 'announcement:write'
ON CONFLICT DO NOTHING;

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcement_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_deliveries ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.notifications FROM anon;
REVOKE ALL ON public.announcements FROM anon;
REVOKE ALL ON public.announcement_targets FROM anon;
REVOKE ALL ON public.notification_deliveries FROM anon;
GRANT SELECT, UPDATE ON public.notifications TO authenticated;
GRANT SELECT ON public.announcements TO authenticated;
GRANT SELECT ON public.announcement_targets TO authenticated;
GRANT SELECT ON public.notification_deliveries TO authenticated;

DROP POLICY IF EXISTS "Users can read own notifications" ON public.notifications;
CREATE POLICY "Users can read own notifications" ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can mark own notifications read" ON public.notifications;
CREATE POLICY "Users can mark own notifications read" ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid() AND read_at IS NOT NULL);

DROP POLICY IF EXISTS "Scoped users can read announcements" ON public.announcements;
CREATE POLICY "Scoped users can read announcements" ON public.announcements
  FOR SELECT TO authenticated
  USING (public.can_read_announcement(id));

DROP POLICY IF EXISTS "Users can read own announcement targets" ON public.announcement_targets;
CREATE POLICY "Users can read own announcement targets" ON public.announcement_targets
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Users can read own delivery ledger" ON public.notification_deliveries;
CREATE POLICY "Users can read own delivery ledger" ON public.notification_deliveries
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

COMMIT;

-- Rollback note: drop delivery ledger, targets, announcements and notifications
-- together. Reads are user-scoped; fan-out writes use the service role only.
