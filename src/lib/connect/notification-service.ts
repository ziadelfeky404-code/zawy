import 'server-only';

import type { TranslationKey } from '@/i18n';
import { ApiError } from '@/lib/api/errors';
import {
  appendAuditEvent,
  requireTenantPermission,
  type AuthContext,
} from '@/lib/auth/context';
import { sendNotificationEmail } from '@/lib/notifications/mail-adapter';
import { getAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { Tables } from '@/types/database';
import type { AnnouncementInput } from './notification-validation';

export type NotificationRow = Tables<'notifications'>;
export type AnnouncementRow = Tables<'announcements'>;

type Client = NonNullable<Awaited<ReturnType<typeof createClient>>>;

async function getClient(): Promise<Client> {
  const client = await createClient();
  if (!client) throw new ApiError(503, 'auth_unavailable', 'error.generic');
  return client;
}

function fail(error: { message: string }, key: TranslationKey = 'error.generic'): never {
  throw new ApiError(500, 'database_error', key, { detail: error.message });
}

export async function listNotifications(
  context: AuthContext,
  tenantId?: string,
): Promise<NotificationRow[]> {
  if (tenantId) requireTenantPermission(context, tenantId, 'notification:read');
  const client = await getClient();
  let query = client
    .from('notifications')
    .select('*')
    .eq('user_id', context.userId)
    .order('created_at', { ascending: false });
  if (tenantId) query = query.eq('tenant_id', tenantId);
  const { data, error } = await query;
  if (error) fail(error);
  return data ?? [];
}

export async function markNotificationRead(
  context: AuthContext,
  notificationId: string,
): Promise<NotificationRow> {
  const client = await getClient();
  const { data, error } = await client
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId)
    .eq('user_id', context.userId)
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));
  return data;
}

export async function listAnnouncements(
  context: AuthContext,
  tenantId: string,
): Promise<AnnouncementRow[]> {
  requireTenantPermission(context, tenantId, 'notification:read');
  const client = await getClient();
  const { data, error } = await client
    .from('announcements')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('published_at', { ascending: false });
  if (error) fail(error);
  return data ?? [];
}

async function resolveTargets(
  client: Client,
  input: AnnouncementInput,
): Promise<string[]> {
  let candidates: string[] = [];
  if (input.audienceType === 'tenant') {
    const { data, error } = await client
      .from('organization_members')
      .select('user_id')
      .eq('tenant_id', input.tenantId)
      .eq('status', 'active');
    if (error) fail(error);
    candidates = (data ?? []).map((item) => item.user_id);
  } else if (input.audienceType === 'users') {
    candidates = input.userIds ?? [];
  } else {
    const column = input.audienceType === 'class' ? 'class_id' : 'course_id';
    const { data, error } = await client
      .from('enrollments')
      .select('student_id')
      .eq('tenant_id', input.tenantId)
      .eq(column, input.audienceId ?? '')
      .eq('status', 'active');
    if (error) fail(error);
    candidates = (data ?? []).map((item) => item.student_id);
  }

  const unique = [...new Set(candidates)];
  if (unique.length === 0) return [];
  const { data: members, error } = await client
    .from('organization_members')
    .select('user_id')
    .eq('tenant_id', input.tenantId)
    .eq('status', 'active')
    .in('user_id', unique);
  if (error) fail(error);
  const valid = new Set((members ?? []).map((item) => item.user_id));
  return unique.filter((userId) => valid.has(userId));
}

export async function createAnnouncement(
  context: AuthContext,
  input: AnnouncementInput,
): Promise<AnnouncementRow> {
  requireTenantPermission(context, input.tenantId, 'announcement:write');
  const client = await getClient();
  const targetIds = await resolveTargets(client, input);
  const admin = getAdminClient();
  const publishedAt = input.status === 'published' ? new Date().toISOString() : null;

  const { data: announcement, error } = await admin
    .from('announcements')
    .insert({
      tenant_id: input.tenantId,
      author_id: context.userId,
      title: input.title,
      body: input.body,
      audience_type: input.audienceType,
      audience_id: input.audienceId ?? null,
      status: input.status,
      published_at: publishedAt,
    })
    .select('*')
    .single();
  if (error || !announcement) fail(error ?? new Error('no row returned'));

  if (targetIds.length > 0) {
    const { error: targetError } = await admin.from('announcement_targets').insert(
      targetIds.map((userId) => ({
        announcement_id: announcement.id,
        user_id: userId,
        tenant_id: input.tenantId,
      })),
    );
    if (targetError) fail(targetError);

    const { data: notifications, error: notificationError } = await admin
      .from('notifications')
      .insert(
        targetIds.map((userId) => ({
          tenant_id: input.tenantId,
          user_id: userId,
          notification_type: 'announcement',
          title: input.title,
          body: input.body,
          data: { announcement_id: announcement.id },
        })),
      )
      .select('*');
    if (notificationError) fail(notificationError);

    for (const notification of notifications ?? []) {
      const { error: deliveryError } = await admin.from('notification_deliveries').insert({
        tenant_id: input.tenantId,
        notification_id: notification.id,
        user_id: notification.user_id,
        channel: 'in_app',
        status: 'delivered',
        provider: null,
      });
      if (deliveryError) fail(deliveryError);

      const mail = await sendNotificationEmail({
        userId: notification.user_id,
        title: notification.title,
        body: notification.body,
      });
      const { error: mailError } = await admin.from('notification_deliveries').insert({
        tenant_id: input.tenantId,
        notification_id: notification.id,
        user_id: notification.user_id,
        channel: 'email',
        status: mail.status === 'sent' ? 'delivered' : mail.status,
        provider: mail.provider,
      });
      if (mailError) fail(mailError);
    }
  }

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'announcement.published',
    resourceType: 'announcement',
    resourceId: announcement.id,
    metadata: { status: input.status },
  });
  return announcement;
}
