-- ZAWY-045 — ANALYTICS report export ledger. Reports are generated on demand
-- from scoped services; this table records that an export happened, for whom,
-- and how many rows it contained (FR-ANALYTICS-004 audit requirement).

BEGIN;

CREATE TABLE IF NOT EXISTS public.report_exports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  requested_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scope_type TEXT NOT NULL CHECK (scope_type IN ('student', 'class', 'organization')),
  scope_id UUID,
  branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'ready' CHECK (status IN ('pending', 'ready', 'failed')),
  row_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS report_exports_tenant_created_idx
  ON public.report_exports (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS report_exports_requester_idx
  ON public.report_exports (requested_by, created_at DESC);

INSERT INTO public.permissions (code, module, description) VALUES
  ('analytics:read', 'ANALYTICS', 'Read scoped analytics reports'),
  ('analytics:export', 'ANALYTICS', 'Export scoped analytics reports as CSV')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE p.code = 'analytics:read'
   AND r.code IN ('owner', 'org_admin', 'teacher', 'specialist')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE p.code = 'analytics:export'
   AND r.code IN ('owner', 'org_admin', 'teacher')
ON CONFLICT DO NOTHING;

ALTER TABLE public.report_exports ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.report_exports FROM anon;
GRANT SELECT, INSERT ON public.report_exports TO authenticated;

DROP POLICY IF EXISTS "Users can read their own exports" ON public.report_exports;
CREATE POLICY "Users can read their own exports" ON public.report_exports
  FOR SELECT TO authenticated
  USING (requested_by = auth.uid() OR public.is_tenant_admin(tenant_id));

DROP POLICY IF EXISTS "Users can record their own exports" ON public.report_exports;
CREATE POLICY "Users can record their own exports" ON public.report_exports
  FOR INSERT TO authenticated
  WITH CHECK (
    requested_by = auth.uid() AND
    public.has_tenant_permission(tenant_id, 'analytics:export')
  );

COMMIT;

-- Rollback note: drop report_exports and remove the two ANALYTICS permissions
-- from role_permissions before deleting the permission rows themselves.
