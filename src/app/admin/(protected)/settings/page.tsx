'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/components/i18n-provider';
import { Save, Loader2 } from 'lucide-react';

interface SiteSetting {
  key: string;
  value: string | null;
  description: string | null;
}

export const dynamic = 'force-dynamic';

export default function SettingsPage() {
  const { t, tp } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const [settings, setSettings] = useState<SiteSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    const { data, error: fetchError } = await supabase
      .from('site_settings')
      .select('*')
      .order('key');

    if (fetchError) {
      setError(t('admin.settings.loadError'));
    } else {
      setSettings(data || []);
    }
    setLoading(false);
  }, [supabase, t]);

  useEffect(() => {
    void fetchSettings();
  }, [fetchSettings]);

  const handleSave = async () => {
    setSaving(true);
    setMessage('');
    setError('');
    let failed = false;

    for (const setting of settings) {
      if (setting.value !== null) {
        const { error: updateError } = await supabase
          .from('site_settings')
          .update({ value: setting.value, updated_at: new Date().toISOString() })
          .eq('key', setting.key);

        if (updateError) failed = true;
      }
    }

    setSaving(false);
    if (failed) {
      setError(t('admin.settings.saveError'));
    } else {
      setMessage(t('admin.settings.saved'));
    }
  };

  const updateSetting = (key: string, value: string) => {
    setSettings((current) =>
      current.map((setting) => (setting.key === key ? { ...setting, value } : setting)),
    );
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{t('admin.settings.title')}</h1>
        <Button type="button" onClick={handleSave} disabled={saving}>
          {saving ? (
            <Loader2 className="w-4 h-4 me-2 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="w-4 h-4 me-2" aria-hidden="true" />
          )}
          {t('admin.settings.saveChanges')}
        </Button>
      </div>

      <div aria-live="polite" aria-atomic="true">
        {message && <p className="mb-4 text-sm text-green-700 bg-green-50 p-3 rounded-lg">{message}</p>}
        {error && (
          <p role="alert" className="mb-4 text-sm text-red-700 bg-red-50 p-3 rounded-lg">
            {error}
          </p>
        )}
      </div>

      {loading && (
        <p className="mb-4 text-sm text-muted-foreground" role="status">
          {t('admin.loading')}
        </p>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {settings.map((setting) => (
          <Card key={setting.key}>
            <CardHeader>
              <CardTitle className="text-lg">{setting.description || setting.key}</CardTitle>
            </CardHeader>
            <CardContent>
              <Input
                aria-label={setting.description || setting.key}
                value={setting.value ?? ''}
                onChange={(event) => updateSetting(setting.key, event.target.value)}
                placeholder={tp('admin.settings.placeholder', {
                  name: setting.description || setting.key,
                })}
              />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
