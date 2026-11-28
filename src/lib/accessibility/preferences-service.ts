import 'server-only';

import { ApiError } from '@/lib/api/errors';
import { appendAuditEvent, requireUser } from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/server';
import type { Json } from '@/types/database';
import {
  accessibilityPreferencesSchema,
  accessibilityProfileName,
  defaultAccessibilityPreferences,
  normalizePreferences,
  type AccessibilityPreferences,
} from './preferences';

type PreferencesRow = {
  id: string;
  user_id: string | null;
  tenant_id: string | null;
  name: string;
  settings: Json;
  is_default: boolean;
};

export async function getPreferences(): Promise<AccessibilityPreferences> {
  const auth = await requireUser();
  const supabase = await createClient();
  if (!supabase) throw new ApiError(503, 'auth_unavailable', 'error.generic');

  const { data, error } = await supabase
    .from('accessibility_profiles')
    .select('id, user_id, tenant_id, name, settings, is_default')
    .eq('user_id', auth.userId)
    .eq('name', accessibilityProfileName)
    .maybeSingle();
  if (error && error.code !== 'PGRST116') {
    throw new ApiError(500, 'database_error', 'error.generic', { detail: error.message });
  }

  return normalizePreferences((data as PreferencesRow | null)?.settings);
}

export async function savePreferences(input: unknown): Promise<AccessibilityPreferences> {
  const parsed = accessibilityPreferencesSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = Object.fromEntries(
      Object.entries(parsed.error.flatten().fieldErrors).map(([field, messages]) => [
        field,
        messages.join(' '),
      ]),
    );
    throw new ApiError(400, 'validation_failed', 'validation.invalid', fieldErrors);
  }
  const preferences =
    Object.keys(parsed.data).length === 0 ? defaultAccessibilityPreferences : parsed.data;

  const auth = await requireUser();
  const supabase = await createClient();
  if (!supabase) throw new ApiError(503, 'auth_unavailable', 'error.generic');

  const tenantId = auth.memberships[0]?.tenantId ?? null;
  const settings = preferences as unknown as Json;
  const { data: existing, error: lookupError } = await supabase
    .from('accessibility_profiles')
    .select('id')
    .eq('user_id', auth.userId)
    .eq('name', accessibilityProfileName)
    .maybeSingle();
  if (lookupError && lookupError.code !== 'PGRST116') {
    throw new ApiError(500, 'database_error', 'error.generic', { detail: lookupError.message });
  }

  const { error } = existing
    ? await supabase
        .from('accessibility_profiles')
        .update({ settings, updated_at: new Date().toISOString() })
        .eq('id', existing.id)
    : await supabase.from('accessibility_profiles').insert({
        user_id: auth.userId,
        tenant_id: tenantId,
        name: accessibilityProfileName,
        settings,
        is_default: true,
      });
  if (error) {
    throw new ApiError(500, 'database_error', 'error.generic', { detail: error.message });
  }

  await appendAuditEvent({
    tenantId,
    actorUserId: auth.userId,
    action: 'accessibility.preferences.updated',
    resourceType: 'accessibility_profile',
    metadata: { keys: Object.keys(preferences) as unknown as Json },
  });

  return preferences;
}
