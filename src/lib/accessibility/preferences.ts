import { z } from 'zod';

/** Client/server-neutral accessibility preference contract. */
export const accessibilityPreferencesSchema = z.strictObject({
  textSize: z.enum(['normal', 'large']).default('normal'),
  highContrast: z.boolean().default(false),
  reducedMotion: z.boolean().default(false),
});

export type AccessibilityPreferences = z.infer<typeof accessibilityPreferencesSchema>;

export const defaultAccessibilityPreferences: AccessibilityPreferences = {
  textSize: 'normal',
  highContrast: false,
  reducedMotion: false,
};

export const accessibilityProfileName = 'default';
export const accessibilityStorageKey = 'zawy.accessibility';

export function normalizePreferences(value: unknown): AccessibilityPreferences {
  const parsed = accessibilityPreferencesSchema.safeParse(value);
  return parsed.success ? parsed.data : defaultAccessibilityPreferences;
}
