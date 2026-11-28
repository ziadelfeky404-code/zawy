-- ZAWY-013/014/015/016/017/018 — CORE: tenant identity, RBAC, memberships,
-- accessibility preferences, feature flags and append-only audit log.

BEGIN;

-- -----------------------------------------------------------------------------
-- Tables
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  locale_default TEXT NOT NULL DEFAULT 'ar',
  timezone_default TEXT NOT NULL DEFAULT 'Africa/Cairo',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (slug)
);

CREATE TABLE IF NOT EXISTS public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  code TEXT NOT NULL,
  address_ref TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, code)
);

CREATE TABLE IF NOT EXISTS public.user_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  tenant_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  full_name TEXT,
  avatar_url TEXT,
  locale TEXT NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar', 'en')),
  timezone TEXT NOT NULL DEFAULT 'Africa/Cairo',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  scope TEXT NOT NULL CHECK (scope IN ('platform', 'tenant')),
  name TEXT NOT NULL,
  is_system BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  module TEXT NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.organization_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  branch_ids UUID[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'invited' CHECK (status IN ('invited', 'active', 'suspended')),
  invited_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  accepted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (tenant_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.support_grants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  actor_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  support_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  purpose TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.accessibility_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  settings JSONB NOT NULL DEFAULT '{}'::JSONB,
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.feature_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  description TEXT,
  default_value BOOLEAN NOT NULL DEFAULT false,
  scope JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('success', 'denied', 'error')),
  request_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.platform_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  value JSONB NOT NULL DEFAULT '{}'::JSONB,
  is_public BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Link intake records created by the public site to an optional tenant.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_messages_tenant_fkey') THEN
    ALTER TABLE public.contact_messages
      ADD CONSTRAINT contact_messages_tenant_fkey
      FOREIGN KEY (tenant_id) REFERENCES public.organizations(id) ON DELETE SET NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pilot_requests_tenant_fkey') THEN
    ALTER TABLE public.pilot_requests
      ADD CONSTRAINT pilot_requests_tenant_fkey
      FOREIGN KEY (tenant_id) REFERENCES public.organizations(id) ON DELETE SET NULL;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- updated_at automation for the new tables
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  target_table TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'organizations', 'branches', 'user_profiles', 'organization_members',
    'accessibility_profiles', 'feature_flags', 'platform_settings'
  ]
  LOOP
    EXECUTE format(
      'CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.%I
       FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', target_table
    );
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS organization_members_user_status_idx
  ON public.organization_members (user_id, status);
CREATE INDEX IF NOT EXISTS audit_logs_tenant_created_idx
  ON public.audit_logs (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_logs_actor_created_idx
  ON public.audit_logs (actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS accessibility_profiles_user_idx
  ON public.accessibility_profiles (user_id);

-- -----------------------------------------------------------------------------
-- Authorization helpers (SECURITY DEFINER with pinned search_path)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_profiles
    WHERE id = auth.uid() AND role = 'super_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_tenant_membership(p_tenant UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.organization_members m
    WHERE m.tenant_id = p_tenant
      AND m.user_id = auth.uid()
      AND m.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.has_tenant_permission(p_tenant UUID, p_permission TEXT)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.organization_members m
      JOIN public.role_permissions rp ON rp.role_id = m.role_id
      JOIN public.permissions p ON p.id = rp.permission_id
     WHERE m.tenant_id = p_tenant
       AND m.user_id = auth.uid()
       AND m.status = 'active'
       AND p.code = p_permission
  );
$$;

CREATE OR REPLACE FUNCTION public.is_tenant_admin(p_tenant UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT public.is_platform_admin()
      OR EXISTS (
        SELECT 1
          FROM public.organization_members m
          JOIN public.roles r ON r.id = m.role_id
         WHERE m.tenant_id = p_tenant
           AND m.user_id = auth.uid()
           AND m.status = 'active'
           AND r.code IN ('owner', 'org_admin')
      );
$$;

CREATE OR REPLACE FUNCTION public.can_access_branch(p_tenant UUID, p_branch UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT public.is_tenant_admin(p_tenant)
      OR EXISTS (
        SELECT 1 FROM public.organization_members m
         WHERE m.tenant_id = p_tenant
           AND m.user_id = auth.uid()
           AND m.status = 'active'
           AND (cardinality(m.branch_ids) = 0 OR p_branch = ANY(m.branch_ids))
      );
$$;

CREATE OR REPLACE FUNCTION public.shares_tenant_with_profile(p_user UUID)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
      FROM public.user_profiles target
      JOIN public.organization_members mine
        ON mine.tenant_id = target.tenant_id
     WHERE target.user_id = p_user
       AND mine.user_id = auth.uid()
       AND mine.status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_tenant_membership(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_tenant_permission(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_tenant_admin(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_access_branch(UUID, UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shares_tenant_with_profile(UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_tenant_membership(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_tenant_permission(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_tenant_admin(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_branch(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.shares_tenant_with_profile(UUID) TO authenticated;

-- -----------------------------------------------------------------------------
-- Owner bootstrap: the creator of an organization becomes its owner.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.bootstrap_organization_owner()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    INSERT INTO public.organization_members (tenant_id, user_id, role_id, status, accepted_at)
    SELECT NEW.id, auth.uid(), r.id, 'active', now()
      FROM public.roles r
     WHERE r.code = 'owner'
    ON CONFLICT (tenant_id, user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_bootstrap_organization_owner ON public.organizations;
CREATE TRIGGER trg_bootstrap_organization_owner
AFTER INSERT ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.bootstrap_organization_owner();

-- -----------------------------------------------------------------------------
-- Seeded role and permission catalog
-- -----------------------------------------------------------------------------
INSERT INTO public.roles (code, scope, name) VALUES
  ('owner', 'tenant', 'Organization owner'),
  ('org_admin', 'tenant', 'Organization administrator'),
  ('teacher', 'tenant', 'Teacher'),
  ('student', 'tenant', 'Student'),
  ('parent', 'tenant', 'Parent / guardian'),
  ('specialist', 'tenant', 'Specialist'),
  ('super_admin', 'platform', 'Platform super administrator')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.permissions (code, module, description) VALUES
  ('org:read', 'CORE', 'Read organization data'),
  ('org:write', 'CORE', 'Modify organization data'),
  ('branch:read', 'CORE', 'Read branches'),
  ('branch:write', 'CORE', 'Modify branches'),
  ('member:read', 'CORE', 'Read members'),
  ('member:write', 'CORE', 'Invite or modify members'),
  ('student:read', 'CORE', 'Read student profiles'),
  ('student:write', 'CORE', 'Create or modify student profiles'),
  ('course:read', 'LEARN', 'Read courses'),
  ('course:write', 'LEARN', 'Create or modify courses'),
  ('lesson:read', 'LEARN', 'Read lessons'),
  ('lesson:write', 'LEARN', 'Create or modify lessons'),
  ('assignment:read', 'LEARN', 'Read assignments'),
  ('assignment:write', 'LEARN', 'Create or modify assignments'),
  ('submission:read', 'LEARN', 'Read submissions'),
  ('submission:review', 'LEARN', 'Review submissions'),
  ('assessment:read', 'ASSESS', 'Read assessments'),
  ('assessment:write', 'ASSESS', 'Create or modify assessments'),
  ('attempt:read', 'ASSESS', 'Read own attempts'),
  ('result:review', 'ASSESS', 'Review assessment results'),
  ('message:read', 'CONNECT', 'Read conversations'),
  ('message:write', 'CONNECT', 'Send messages'),
  ('report:read', 'ANALYTICS', 'Read reports'),
  ('report:export', 'ANALYTICS', 'Export reports'),
  ('accessibility:read', 'ACCESS', 'Read accessibility preferences'),
  ('accessibility:write', 'ACCESS', 'Modify accessibility preferences'),
  ('audit:read', 'CORE', 'Read audit log'),
  ('billing:read', 'CORE', 'Read billing state'),
  ('billing:write', 'CORE', 'Modify billing state'),
  ('content:read', 'CONTENT', 'Read content assets'),
  ('content:write', 'CONTENT', 'Create content assets'),
  ('content:review', 'CONTENT', 'Review content assets'),
  ('ai:suggest', 'AI', 'Request governed AI suggestions')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code IN ('owner', 'org_admin')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code = 'teacher'
   AND p.code IN (
     'org:read', 'branch:read', 'member:read', 'student:read',
     'course:read', 'course:write', 'lesson:read', 'lesson:write',
     'assignment:read', 'assignment:write', 'submission:read', 'submission:review',
     'assessment:read', 'assessment:write', 'result:review',
     'message:read', 'message:write', 'report:read',
     'content:read', 'content:write', 'accessibility:read'
   )
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code = 'student'
   AND p.code IN (
     'course:read', 'lesson:read', 'assignment:read', 'submission:read',
     'assessment:read', 'attempt:read', 'message:read', 'message:write',
     'content:read', 'accessibility:read', 'accessibility:write'
   )
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code = 'parent'
   AND p.code IN ('student:read', 'course:read', 'lesson:read', 'report:read',
                  'message:read', 'message:write', 'accessibility:read')
ON CONFLICT DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
  FROM public.roles r
  CROSS JOIN public.permissions p
 WHERE r.code = 'specialist'
   AND p.code IN ('student:read', 'student:write', 'assessment:read',
                  'report:read', 'content:read', 'accessibility:read',
                  'message:read', 'message:write')
ON CONFLICT DO NOTHING;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.accessibility_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- organizations
DROP POLICY IF EXISTS "Members can read their organization" ON public.organizations;
CREATE POLICY "Members can read their organization" ON public.organizations
  FOR SELECT TO authenticated
  USING (public.is_platform_admin() OR public.has_tenant_membership(id));

DROP POLICY IF EXISTS "Authenticated users can create organization" ON public.organizations;
CREATE POLICY "Authenticated users can create organization" ON public.organizations
  FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "Tenant admins can update organization" ON public.organizations;
CREATE POLICY "Tenant admins can update organization" ON public.organizations
  FOR UPDATE TO authenticated
  USING (public.is_tenant_admin(id)) WITH CHECK (public.is_tenant_admin(id));

DROP POLICY IF EXISTS "Platform admins can delete organization" ON public.organizations;
CREATE POLICY "Platform admins can delete organization" ON public.organizations
  FOR DELETE TO authenticated USING (public.is_platform_admin());

-- branches
DROP POLICY IF EXISTS "Members can read branches" ON public.branches;
CREATE POLICY "Members can read branches" ON public.branches
  FOR SELECT TO authenticated USING (public.has_tenant_membership(tenant_id));

DROP POLICY IF EXISTS "Admins can write branches" ON public.branches;
CREATE POLICY "Admins can write branches" ON public.branches
  FOR ALL TO authenticated
  USING (public.has_tenant_permission(tenant_id, 'branch:write'))
  WITH CHECK (public.has_tenant_permission(tenant_id, 'branch:write'));

-- user_profiles
DROP POLICY IF EXISTS "Users can read own or shared-tenant profile" ON public.user_profiles;
CREATE POLICY "Users can read own or shared-tenant profile" ON public.user_profiles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_platform_admin() OR public.shares_tenant_with_profile(user_id));

DROP POLICY IF EXISTS "Users can update own profile" ON public.user_profiles;
CREATE POLICY "Users can update own profile" ON public.user_profiles
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Authenticated users can create own profile" ON public.user_profiles;
CREATE POLICY "Authenticated users can create own profile" ON public.user_profiles
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());

-- role catalog
DROP POLICY IF EXISTS "Authenticated users can read roles" ON public.roles;
CREATE POLICY "Authenticated users can read roles" ON public.roles
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Authenticated users can read permissions" ON public.permissions;
CREATE POLICY "Authenticated users can read permissions" ON public.permissions
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Authenticated users can read role_permissions" ON public.role_permissions;
CREATE POLICY "Authenticated users can read role_permissions" ON public.role_permissions
  FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Platform admins can write role catalog" ON public.roles;
CREATE POLICY "Platform admins can write role catalog" ON public.roles
  FOR ALL TO authenticated USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
DROP POLICY IF EXISTS "Platform admins can write permissions" ON public.permissions;
CREATE POLICY "Platform admins can write permissions" ON public.permissions
  FOR ALL TO authenticated USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());
DROP POLICY IF EXISTS "Platform admins can write role_permissions" ON public.role_permissions;
CREATE POLICY "Platform admins can write role_permissions" ON public.role_permissions
  FOR ALL TO authenticated USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

-- memberships
DROP POLICY IF EXISTS "Members can read memberships" ON public.organization_members;
CREATE POLICY "Members can read memberships" ON public.organization_members
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.has_tenant_membership(tenant_id) OR public.is_platform_admin());

DROP POLICY IF EXISTS "Tenant admins can write memberships" ON public.organization_members;
CREATE POLICY "Tenant admins can write memberships" ON public.organization_members
  FOR ALL TO authenticated
  USING (public.is_tenant_admin(tenant_id)) WITH CHECK (public.is_tenant_admin(tenant_id));

-- support grants
DROP POLICY IF EXISTS "Authorized users can read support grants" ON public.support_grants;
CREATE POLICY "Authorized users can read support grants" ON public.support_grants
  FOR SELECT TO authenticated
  USING (public.is_tenant_admin(tenant_id) OR support_user_id = auth.uid() OR actor_user_id = auth.uid());

DROP POLICY IF EXISTS "Tenant admins can write support grants" ON public.support_grants;
CREATE POLICY "Tenant admins can write support grants" ON public.support_grants
  FOR ALL TO authenticated
  USING (public.is_tenant_admin(tenant_id)) WITH CHECK (public.is_tenant_admin(tenant_id));

-- accessibility profiles
DROP POLICY IF EXISTS "Owner or tenant admin can read accessibility profiles" ON public.accessibility_profiles;
CREATE POLICY "Owner or tenant admin can read accessibility profiles" ON public.accessibility_profiles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_tenant_admin(tenant_id) OR public.is_platform_admin());

-- Tenant admins may read for support, but only the owner (or platform admin)
-- may create, change or delete a personal accessibility profile.
DROP POLICY IF EXISTS "Owner can write accessibility profiles" ON public.accessibility_profiles;
DROP POLICY IF EXISTS "Owner can insert accessibility profiles" ON public.accessibility_profiles;
DROP POLICY IF EXISTS "Owner can update accessibility profiles" ON public.accessibility_profiles;
DROP POLICY IF EXISTS "Owner can delete accessibility profiles" ON public.accessibility_profiles;
CREATE POLICY "Owner can insert accessibility profiles" ON public.accessibility_profiles
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() OR public.is_platform_admin());
CREATE POLICY "Owner can update accessibility profiles" ON public.accessibility_profiles
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_platform_admin())
  WITH CHECK (user_id = auth.uid() OR public.is_platform_admin());
CREATE POLICY "Owner can delete accessibility profiles" ON public.accessibility_profiles
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() OR public.is_platform_admin());

-- feature flags and platform settings
DROP POLICY IF EXISTS "Authenticated users can read feature flags" ON public.feature_flags;
CREATE POLICY "Authenticated users can read feature flags" ON public.feature_flags
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Platform admins can write feature flags" ON public.feature_flags;
CREATE POLICY "Platform admins can write feature flags" ON public.feature_flags
  FOR ALL TO authenticated USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "Public can read public platform settings" ON public.platform_settings;
CREATE POLICY "Public can read public platform settings" ON public.platform_settings
  FOR SELECT USING (is_public = true);
DROP POLICY IF EXISTS "Platform admins can write platform settings" ON public.platform_settings;
CREATE POLICY "Platform admins can write platform settings" ON public.platform_settings
  FOR ALL TO authenticated USING (public.is_platform_admin()) WITH CHECK (public.is_platform_admin());

-- audit log: append-only
DROP POLICY IF EXISTS "Authorized users can read audit log" ON public.audit_logs;
CREATE POLICY "Authorized users can read audit log" ON public.audit_logs
  FOR SELECT TO authenticated
  USING (public.is_platform_admin() OR public.is_tenant_admin(tenant_id));

DROP POLICY IF EXISTS "Authenticated users can append audit events" ON public.audit_logs;
CREATE POLICY "Authenticated users can append audit events" ON public.audit_logs
  FOR INSERT TO authenticated
  WITH CHECK (actor_user_id = auth.uid() OR public.is_platform_admin());

COMMIT;

-- Rollback note:
--   Drop policies, triggers and tables in reverse dependency order. Do not
--   rollback after real organization data exists without an approved forward fix.
