'use server';

import { revalidateTag } from 'next/cache';
import { productsCacheTag } from '@/lib/website-data';

export async function revalidateProducts(): Promise<void> {
  revalidateTag(productsCacheTag);
}
