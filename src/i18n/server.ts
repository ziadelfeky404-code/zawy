import 'server-only';
import { cookies } from 'next/headers';
import { defaultLocale, isLocale, localeCookieName, type Locale } from './index';

export async function getServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const value = cookieStore.get(localeCookieName)?.value;
  return isLocale(value) ? value : defaultLocale;
}
