/**
 * ZAWY-021 — Trusted server-only Supabase client.
 *
 * Uses the service-role key to write public form submissions after the API
 * layer has validated and rate-limited them. NEVER import this from a client
 * component or expose the key through NEXT_PUBLIC_*.
 */
import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

let cached: ReturnType<typeof createClient<Database>> | null = null;

export function getAdminClient() {
  if (typeof window !== 'undefined') {
    throw new Error('getAdminClient() is server-only');
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !url.startsWith('https://') || !serviceKey) {
    throw new Error('Missing server-side Supabase configuration');
  }

  if (!cached) {
    cached = createClient<Database>(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { 'X-ZAWY-Server': 'form-api' } },
    });
  }

  return cached;
}
