'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  FormStatus,
  SelectField,
  TextareaField,
  TextField,
} from '@/components/forms/form-controls';
import type { FormPhase } from '@/components/forms/use-public-form';
import { parseApiError } from '@/components/forms/public-form-api';
import { useI18n } from '@/components/i18n-provider';
import { formatDate, type TranslationKey } from '@/i18n';

type NotificationItem = { id: string; title: string; body: string; readAt: string | null };
type AnnouncementItem = { id: string; title: string; status: string };
type Audience = 'tenant' | 'class' | 'course' | 'users';
type Status = { phase: FormPhase; message: string };

const AUDIENCE_KEYS: Record<Audience, TranslationKey> = {
  tenant: 'connect.audience.tenant',
  class: 'connect.audience.class',
  course: 'connect.audience.course',
  users: 'connect.audience.users',
};

async function readPayload(response: Response): Promise<Record<string, unknown>> {
  return (await response.json().catch(() => ({}))) as Record<string, unknown>;
}

export function NotificationsPanel({
  tenantId,
  canPublish,
  notifications: initialNotifications,
  announcements: initialAnnouncements,
}: {
  tenantId: string;
  canPublish: boolean;
  notifications: NotificationItem[];
  announcements: AnnouncementItem[];
}) {
  const { t, locale } = useI18n();
  const [notifications, setNotifications] = useState(initialNotifications);
  const [announcements, setAnnouncements] = useState(initialAnnouncements);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<Audience>('tenant');
  const [audienceId, setAudienceId] = useState('');
  const [userIds, setUserIds] = useState('');
  const [publishStatus, setPublishStatus] = useState<Status>({ phase: 'idle', message: '' });

  async function markRead(notification: NotificationItem) {
    setNotifications((current) =>
      current.map((item) =>
        item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item,
      ),
    );
    const response = await fetch(`/api/v1/notifications/${notification.id}/read`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    });
    if (!response.ok) {
      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id ? { ...item, readAt: notification.readAt } : item,
        ),
      );
      const payload = await readPayload(response);
      setPublishStatus({
        phase: 'error',
        message: parseApiError(payload, t('connect.notifications.loadFailed')),
      });
    }
  }

  async function publish() {
    setPublishStatus({ phase: 'submitting', message: '' });
    try {
      const parsedUserIds = userIds
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);
      const response = await fetch('/api/v1/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          title,
          body,
          audienceType: audience,
          audienceId: audience === 'tenant' ? null : audienceId || null,
          userIds: audience === 'users' ? parsedUserIds : undefined,
          status: 'published',
        }),
      });
      const payload = await readPayload(response);
      if (!response.ok) {
        throw new Error(parseApiError(payload, t('connect.announcement.failed')));
      }
      const created = payload.announcement as AnnouncementItem | undefined;
      if (created) setAnnouncements((current) => [created, ...current]);
      setTitle('');
      setBody('');
      setAudienceId('');
      setUserIds('');
      setPublishStatus({ phase: 'success', message: t('connect.announcement.created') });
    } catch (error) {
      setPublishStatus({
        phase: 'error',
        message: error instanceof Error ? error.message : t('connect.announcement.failed'),
      });
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="space-y-6">
        <Card>
          <CardContent className="space-y-4 pt-6">
            <h2 className="text-lg font-semibold">{t('connect.notifications.title')}</h2>
            {notifications.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('connect.notifications.empty')}</p>
            ) : (
              <ul className="space-y-3" aria-live="polite">
                {notifications.map((notification) => (
                  <li key={notification.id} className="rounded-lg border p-3">
                    <p className="font-medium">{notification.title}</p>
                    <p dir="auto">{notification.body}</p>
                    {notification.readAt && (
                      <p className="text-xs text-muted-foreground">
                        {formatDate(locale, notification.readAt)}
                      </p>
                    )}
                    {!notification.readAt && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="mt-2"
                        onClick={() => void markRead(notification)}
                      >
                        {t('connect.notifications.markRead')}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 pt-6">
            <h2 className="text-lg font-semibold">{t('connect.notifications.announcements')}</h2>
            {announcements.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t('connect.notifications.noAnnouncements')}
              </p>
            ) : (
              <ul className="space-y-2">
                {announcements.map((announcement) => (
                  <li key={announcement.id} className="rounded-lg border p-3">
                    <p className="font-medium">{announcement.title}</p>
                    <p className="text-xs text-muted-foreground">{announcement.status}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {canPublish && (
        <Card>
          <CardContent className="space-y-4 pt-6">
            <h2 className="text-lg font-semibold">{t('connect.announcement.create')}</h2>
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void publish();
              }}
            >
              <TextField
                id="announcement-title"
                label={t('connect.announcement.title')}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
              />
              <TextareaField
                id="announcement-body"
                label={t('connect.announcement.body')}
                value={body}
                onChange={(event) => setBody(event.target.value)}
                required
              />
              <SelectField
                id="announcement-audience"
                label={t('connect.announcement.audienceType')}
                value={audience}
                onChange={(event) => setAudience(event.target.value as Audience)}
                options={(Object.keys(AUDIENCE_KEYS) as Audience[]).map((key) => ({
                  value: key,
                  label: t(AUDIENCE_KEYS[key]),
                }))}
              />
              {audience === 'class' || audience === 'course' ? (
                <TextField
                  id="announcement-audience-id"
                  label={t('connect.announcement.audienceId')}
                  dir="ltr"
                  lang="en"
                  value={audienceId}
                  onChange={(event) => setAudienceId(event.target.value)}
                  required
                />
              ) : null}
              {audience === 'users' ? (
                <TextField
                  id="announcement-user-ids"
                  label={t('connect.announcement.userIds')}
                  dir="ltr"
                  lang="en"
                  value={userIds}
                  onChange={(event) => setUserIds(event.target.value)}
                  required
                />
              ) : null}
              <Button type="submit" disabled={publishStatus.phase === 'submitting'}>
                {t('connect.announcement.create')}
              </Button>
              <FormStatus phase={publishStatus.phase} message={publishStatus.message} />
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
