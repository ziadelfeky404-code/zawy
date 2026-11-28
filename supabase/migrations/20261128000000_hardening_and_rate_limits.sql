-- ZAWY-009/011/012/021/022 — CMS hardening, timestamp automation,
-- hardened admin helpers, server-only form writes, persisted rate limits.
-- Applies on top of 20261127000000_baseline.sql. Safe to re-run where noted.

BEGIN;

-- -----------------------------------------------------------------------------
-- 1. updated_at automation
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  target_table TEXT;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'site_settings', 'homepage_sections', 'products', 'vision_mission',
    'why_us_items', 'who_we_serve', 'pilot_program', 'contact_info',
    'contact_messages', 'pilot_requests', 'media_assets', 'admin_profiles'
  ]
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
-- 2. Hardened admin helpers (pinned search_path, no recursion)
-- -----------------------------------------------------------------------------
ALTER FUNCTION public.is_admin() SET search_path = public, pg_temp;

CREATE OR REPLACE FUNCTION public.is_super_admin()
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

-- -----------------------------------------------------------------------------
-- 3. site_settings: explicit public scope
-- -----------------------------------------------------------------------------
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT false;

UPDATE public.site_settings
SET is_public = true
WHERE key IN (
  'site_name', 'site_description', 'site_email', 'site_phone', 'site_address'
);

DROP POLICY IF EXISTS "Public can read site_settings" ON public.site_settings;
CREATE POLICY "Public can read public site_settings"
  ON public.site_settings FOR SELECT
  USING (is_public = true);

-- -----------------------------------------------------------------------------
-- 4. pilot_program singleton
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  row_count BIGINT;
BEGIN
  SELECT count(*) INTO row_count FROM public.pilot_program;
  IF row_count <= 1 THEN
    CREATE UNIQUE INDEX IF NOT EXISTS pilot_program_singleton_key
      ON public.pilot_program ((1));
  ELSE
    RAISE WARNING
      'pilot_program has % rows; singleton index skipped until duplicates are resolved', row_count;
  END IF;
END $$;

-- -----------------------------------------------------------------------------
-- 5. media_assets: real FK and public read honoring is_public
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'media_assets_created_by_fkey'
  ) THEN
    ALTER TABLE public.media_assets
      ADD CONSTRAINT media_assets_created_by_fkey
      FOREIGN KEY (created_by) REFERENCES public.admin_profiles(id) ON DELETE SET NULL
      NOT VALID;
  END IF;
END $$;

DROP POLICY IF EXISTS "Public can read public media_assets" ON public.media_assets;
CREATE POLICY "Public can read public media_assets"
  ON public.media_assets FOR SELECT
  USING (is_public = true);

-- -----------------------------------------------------------------------------
-- 6. Forms: governance columns, no direct anonymous INSERT, retention DELETE
-- -----------------------------------------------------------------------------
ALTER TABLE public.contact_messages
  ADD COLUMN IF NOT EXISTS tenant_id UUID,
  ADD COLUMN IF NOT EXISTS consent_ref TEXT,
  ADD COLUMN IF NOT EXISTS ip_hash TEXT,
  ADD COLUMN IF NOT EXISTS retention_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

ALTER TABLE public.pilot_requests
  ADD COLUMN IF NOT EXISTS tenant_id UUID,
  ADD COLUMN IF NOT EXISTS consent_ref TEXT,
  ADD COLUMN IF NOT EXISTS ip_hash TEXT,
  ADD COLUMN IF NOT EXISTS retention_until TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- The API routes now write with the server-only service role. These policies
-- must be gone: they bypass Zod, honeypot and abuse controls.
DROP POLICY IF EXISTS "Anyone can create contact_messages" ON public.contact_messages;
DROP POLICY IF EXISTS "Anyone can create pilot_requests" ON public.pilot_requests;

DROP POLICY IF EXISTS "Admin can delete contact_messages" ON public.contact_messages;
CREATE POLICY "Admin can delete contact_messages"
  ON public.contact_messages FOR DELETE TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admin can delete pilot_requests" ON public.pilot_requests;
CREATE POLICY "Admin can delete pilot_requests"
  ON public.pilot_requests FOR DELETE TO authenticated
  USING (public.is_admin());

CREATE INDEX IF NOT EXISTS contact_messages_status_created_idx
  ON public.contact_messages (status, created_at DESC);
CREATE INDEX IF NOT EXISTS pilot_requests_status_created_idx
  ON public.pilot_requests (status, created_at DESC);

-- -----------------------------------------------------------------------------
-- 7. admin_profiles: block self-escalation
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can update own profile" ON public.admin_profiles;
DROP POLICY IF EXISTS "Super admin can update admin profiles" ON public.admin_profiles;
CREATE POLICY "Super admin can update admin profiles"
  ON public.admin_profiles FOR UPDATE TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- -----------------------------------------------------------------------------
-- 8. Persisted rate limiting (service-role only)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rate_limit_counters (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL
);

ALTER TABLE public.rate_limit_counters ENABLE ROW LEVEL SECURITY;
-- No policies: anon/authenticated cannot read or write. service_role bypasses RLS.

CREATE OR REPLACE FUNCTION public.consume_rate_limit(
  p_key TEXT,
  p_window_seconds INTEGER DEFAULT 600,
  p_max INTEGER DEFAULT 5
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  current_count INTEGER;
  current_expires TIMESTAMPTZ;
BEGIN
  SELECT count, expires_at
    INTO current_count, current_expires
    FROM public.rate_limit_counters
   WHERE key = p_key
   FOR UPDATE;

  IF NOT FOUND OR now() > current_expires THEN
    INSERT INTO public.rate_limit_counters (key, count, window_start, expires_at)
    VALUES (p_key, 1, now(), now() + make_interval(secs => p_window_seconds))
    ON CONFLICT (key) DO UPDATE
      SET count = 1,
          window_start = now(),
          expires_at = now() + make_interval(secs => p_window_seconds);
    RETURN TRUE;
  END IF;

  IF current_count >= p_max THEN
    RETURN FALSE;
  END IF;

  UPDATE public.rate_limit_counters
     SET count = count + 1
   WHERE key = p_key;
  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.cleanup_expired_rate_limits()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.rate_limit_counters
   WHERE expires_at < now() - interval '1 hour';
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cleanup_expired_rate_limits() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_rate_limits() TO service_role;

COMMIT;

-- Rollback note:
--   Drop the two functions, the rate_limit_counters table, the singleton index,
--   the added columns, the updated_at triggers, and restore the two original
--   "Anyone can create ..." policies only if the API server path is also rolled back.
