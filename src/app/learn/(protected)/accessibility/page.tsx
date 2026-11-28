'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAccessibility } from '@/components/accessibility-provider';
import { useI18n } from '@/components/i18n-provider';

export default function AccessibilityPage() {
  const { t } = useI18n();
  const { preferences, update, saving } = useAccessibility();
  const [announcement, setAnnouncement] = useState('');

  useEffect(() => {
    if (!saving) setAnnouncement(t('a11y.saved'));
  }, [saving, t]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{t('learn.student.accessibility')}</h1>
        <p className="text-muted-foreground">{t('learn.student.accessibilityHint')}</p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">{t('learn.student.accessibility')}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div role="status" aria-live="polite" className="sr-only">
            {announcement}
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">{t('a11y.textSize')}</legend>
            {(['normal', 'large'] as const).map((value) => (
              <label key={value} className="flex items-center gap-3">
                <input
                  type="radio"
                  name="text-size"
                  value={value}
                  checked={preferences.textSize === value}
                  onChange={() => void update({ textSize: value })}
                  className="h-4 w-4 accent-primary"
                />
                <span>{t(value === 'large' ? 'a11y.textSizeLarge' : 'a11y.textSizeNormal')}</span>
              </label>
            ))}
          </fieldset>

          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={preferences.highContrast}
              onChange={(event) => void update({ highContrast: event.target.checked })}
              className="h-4 w-4 accent-primary"
            />
            <span>{t('a11y.highContrast')}</span>
          </label>

          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={preferences.reducedMotion}
              onChange={(event) => void update({ reducedMotion: event.target.checked })}
              className="h-4 w-4 accent-primary"
            />
            <span>{t('a11y.reducedMotion')}</span>
          </label>
        </CardContent>
      </Card>
    </div>
  );
}
