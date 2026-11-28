import { unstable_cache } from 'next/cache';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ContactInfo,
  HomepageSection,
  PilotProgram,
  Product,
  VisionMission,
  WhoWeServeItem,
  WhyUsItem,
} from '@/types/supabase';
import type { Database, Json } from '@/types/database';
import type { ProductStatus } from '@/types/supabase';

let publicClient: SupabaseClient<Database> | null = null;

function getPublicClient(): SupabaseClient<Database> | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key || !url.startsWith('https://') || !url.includes('.supabase.co')) {
    return null;
  }

  if (!publicClient) {
    publicClient = createClient<Database>(url, key, { auth: { persistSession: false } });
  }

  return publicClient;
}

function normalizeDetails(value: Json): string[] | null {
  if (!Array.isArray(value)) return null;
  return value.filter((item): item is string => typeof item === 'string');
}

export async function getSiteSettings(): Promise<Record<string, string>> {
  const supabase = getPublicClient();
  if (!supabase) return {};
  try {
    const { data } = await supabase.from('site_settings').select('key, value');
    return (data || []).reduce((acc: Record<string, string>, item) => {
      if (item.value) acc[item.key] = item.value;
      return acc;
    }, {});
  } catch {
    return {};
  }
}

export async function getHomepageSection(key: string): Promise<HomepageSection | null> {
  const supabase = getPublicClient();
  if (!supabase) return null;
  try {
    const { data } = await supabase
      .from('homepage_sections')
      .select('*')
      .eq('section_key', key)
      .eq('is_published', true)
      .single();
    return data;
  } catch {
    return null;
  }
}

export const productsCacheTag = 'products';

export type PublishedProductFilter = {
  status?: ProductStatus;
};

async function loadPublishedProducts(filter: PublishedProductFilter): Promise<Product[]> {
  const supabase = getPublicClient();
  if (!supabase) return [];
  try {
    let query = supabase
      .from('products')
      .select('*')
      .eq('is_published', true)
      .order('display_order');
    if (filter.status) {
      query = query.eq('status', filter.status);
    }
    const { data } = await query;
    return (data || []).map((row) => ({
      ...row,
      details: normalizeDetails(row.details),
    }));
  } catch {
    return [];
  }
}

/**
 * Cached CMS read. Admin mutations call `revalidateProducts()` after a
 * successful write so published pages never depend on a timed expiry alone.
 */
export function getAllProducts(filter: PublishedProductFilter = {}): Promise<Product[]> {
  return unstable_cache(
    () => loadPublishedProducts(filter),
    ['published-products', filter.status ?? 'all'],
    { tags: [productsCacheTag], revalidate: 3600 },
  )();
}

export async function getVisionMission(): Promise<VisionMission[]> {
  const supabase = getPublicClient();
  if (!supabase) return [];
  try {
    const { data } = await supabase
      .from('vision_mission')
      .select('*')
      .eq('is_published', true)
      .order('display_order');
    return data || [];
  } catch {
    return [];
  }
}

export async function getWhyUsItems(): Promise<WhyUsItem[]> {
  const supabase = getPublicClient();
  if (!supabase) return [];
  try {
    const { data } = await supabase
      .from('why_us_items')
      .select('*')
      .eq('is_published', true)
      .order('display_order');
    return data || [];
  } catch {
    return [];
  }
}

export async function getWhoWeServe(): Promise<WhoWeServeItem[]> {
  const supabase = getPublicClient();
  if (!supabase) return [];
  try {
    const { data } = await supabase
      .from('who_we_serve')
      .select('*')
      .eq('is_published', true)
      .order('display_order');
    return data || [];
  } catch {
    return [];
  }
}

export async function getPilotProgram(): Promise<PilotProgram | null> {
  const supabase = getPublicClient();
  if (!supabase) return null;
  try {
    const { data } = await supabase
      .from('pilot_program')
      .select('*')
      .eq('is_published', true)
      .single();
    return data;
  } catch {
    return null;
  }
}

export async function getContactInfo(): Promise<ContactInfo[]> {
  const supabase = getPublicClient();
  if (!supabase) return [];
  try {
    const { data } = await supabase
      .from('contact_info')
      .select('*')
      .eq('is_published', true)
      .order('display_order');
    return data || [];
  } catch {
    return [];
  }
}
