'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  accessibilityStorageKey,
  defaultAccessibilityPreferences,
  normalizePreferences,
  type AccessibilityPreferences,
} from '@/lib/accessibility/preferences';

type AccessibilityValue = {
  preferences: AccessibilityPreferences;
  update: (next: Partial<AccessibilityPreferences>) => Promise<void>;
  saving: boolean;
};

const AccessibilityContext = createContext<AccessibilityValue | null>(null);

export function applyPreferences(preferences: AccessibilityPreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.textSize = preferences.textSize;
  root.dataset.contrast = preferences.highContrast ? 'high' : 'normal';
  root.dataset.reducedMotion = String(preferences.reducedMotion);
}

function readLocal(): AccessibilityPreferences {
  if (typeof window === 'undefined') return defaultAccessibilityPreferences;
  try {
    const stored = window.localStorage.getItem(accessibilityStorageKey);
    return stored ? normalizePreferences(JSON.parse(stored)) : defaultAccessibilityPreferences;
  } catch {
    return defaultAccessibilityPreferences;
  }
}

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [preferences, setPreferences] = useState<AccessibilityPreferences>(
    defaultAccessibilityPreferences,
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const local = readLocal();
    setPreferences(local);
    applyPreferences(local);

    const controller = new AbortController();
    fetch('/api/v1/accessibility/preferences', { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { preferences?: unknown } | null) => {
        if (!payload?.preferences) return;
        const remote = normalizePreferences(payload.preferences);
        setPreferences(remote);
        applyPreferences(remote);
        window.localStorage.setItem(accessibilityStorageKey, JSON.stringify(remote));
      })
      .catch(() => undefined);

    return () => controller.abort();
  }, []);

  const update = useCallback(async (next: Partial<AccessibilityPreferences>) => {
    const merged = normalizePreferences({ ...preferences, ...next });
    setPreferences(merged);
    applyPreferences(merged);
    setSaving(true);
    try {
      window.localStorage.setItem(accessibilityStorageKey, JSON.stringify(merged));
      await fetch('/api/v1/accessibility/preferences', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(merged),
      });
    } catch {
      // Local preferences still apply when the network is unavailable.
    } finally {
      setSaving(false);
    }
  }, [preferences]);

  const value = useMemo(
    () => ({ preferences, update, saving }),
    [preferences, update, saving],
  );

  return <AccessibilityContext.Provider value={value}>{children}</AccessibilityContext.Provider>;
}

export function useAccessibility(): AccessibilityValue {
  const value = useContext(AccessibilityContext);
  if (!value) {
    throw new Error('useAccessibility must be used inside AccessibilityProvider');
  }
  return value;
}
