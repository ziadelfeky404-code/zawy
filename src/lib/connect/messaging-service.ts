import 'server-only';

import type { TranslationKey } from '@/i18n';
import { ApiError } from '@/lib/api/errors';
import {
  appendAuditEvent,
  requireTenantPermission,
  type AuthContext,
  type Membership,
} from '@/lib/auth/context';
import { createClient } from '@/lib/supabase/server';
import type { Tables } from '@/types/database';
import type { ConversationInput, MessageInput } from './validation';

export type ConversationRow = Tables<'conversations'>;
export type ParticipantRow = Tables<'conversation_participants'>;
export type MessageRow = Tables<'messages'>;

type Client = NonNullable<Awaited<ReturnType<typeof createClient>>>;
type ParticipantRole = ParticipantRow['participant_role'];

async function getClient(): Promise<Client> {
  const client = await createClient();
  if (!client) throw new ApiError(503, 'auth_unavailable', 'error.generic');
  return client;
}

function fail(error: { message: string }, key: TranslationKey = 'error.generic'): never {
  throw new ApiError(500, 'database_error', key, { detail: error.message });
}

function roleFromMembership(membership: Membership | undefined): ParticipantRole {
  if (!membership) return 'admin';
  if (membership.role === 'owner' || membership.role === 'org_admin') return 'admin';
  if (membership.role === 'parent' || membership.role === 'student') return membership.role;
  if (membership.role === 'specialist') return 'specialist';
  return 'teacher';
}

async function assertConversationAccess(
  client: Client,
  tenantId: string,
  conversationId: string,
  requireWrite = false,
): Promise<void> {
  const { data: conversation, error } = await client
    .from('conversations')
    .select('tenant_id')
    .eq('id', conversationId)
    .maybeSingle();
  if (error) fail(error);
  if (!conversation || conversation.tenant_id !== tenantId) {
    throw new ApiError(404, 'not_found', 'learn.error.notFound');
  }

  const rpc = requireWrite ? 'can_write_conversation' : 'can_access_conversation';
  const { data: allowed, error: accessError } = await client.rpc(rpc, {
    p_conversation: conversationId,
  });
  if (accessError) fail(accessError);
  if (!allowed) throw new ApiError(403, 'forbidden', 'connect.error.conversationDenied');
}

export async function createConversation(
  context: AuthContext,
  input: ConversationInput,
): Promise<ConversationRow> {
  requireTenantPermission(context, input.tenantId, 'conversation:read');
  const client = await getClient();

  const participants = new Map<string, { participantRole: ParticipantRole; canWrite: boolean }>();
  for (const participant of input.participants) {
    participants.set(participant.userId, {
      participantRole: participant.participantRole,
      canWrite: participant.canWrite,
    });
  }
  if (!participants.has(context.userId)) {
    const membership = context.memberships.find((item) => item.tenantId === input.tenantId);
    participants.set(context.userId, { participantRole: roleFromMembership(membership), canWrite: true });
  }

  const userIds = [...participants.keys()];
  const { data: members, error: memberError } = await client
    .from('organization_members')
    .select('user_id')
    .eq('tenant_id', input.tenantId)
    .eq('status', 'active')
    .in('user_id', userIds);
  if (memberError) fail(memberError);
  if ((members ?? []).length !== userIds.length) {
    throw new ApiError(403, 'forbidden', 'connect.error.participantDenied');
  }

  const { data: conversation, error } = await client
    .from('conversations')
    .insert({
      tenant_id: input.tenantId,
      student_id: input.studentId ?? null,
      class_id: input.classId ?? null,
      topic: input.topic,
      conversation_type: input.conversationType,
      created_by: context.userId,
    })
    .select('*')
    .single();
  if (error || !conversation) fail(error ?? new Error('no row returned'));

  const { error: participantError } = await client.from('conversation_participants').insert(
    userIds.map((userId) => ({
      conversation_id: conversation.id,
      tenant_id: input.tenantId,
      user_id: userId,
      participant_role: participants.get(userId)?.participantRole ?? 'parent',
      can_write: participants.get(userId)?.canWrite ?? true,
    })),
  );
  if (participantError) fail(participantError);

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'conversation.created',
    resourceType: 'conversation',
    resourceId: conversation.id,
  });
  return conversation;
}

export async function listConversations(
  context: AuthContext,
  tenantId: string,
): Promise<ConversationRow[]> {
  requireTenantPermission(context, tenantId, 'conversation:read');
  const client = await getClient();
  const { data: participation, error } = await client
    .from('conversation_participants')
    .select('conversation_id')
    .eq('user_id', context.userId)
    .eq('tenant_id', tenantId);
  if (error) fail(error);
  const ids = [...new Set((participation ?? []).map((item) => item.conversation_id))];
  if (ids.length === 0) return [];

  const { data, error: conversationError } = await client
    .from('conversations')
    .select('*')
    .eq('tenant_id', tenantId)
    .in('id', ids)
    .order('updated_at', { ascending: false });
  if (conversationError) fail(conversationError);
  return data ?? [];
}

export async function listMessages(
  context: AuthContext,
  tenantId: string,
  conversationId: string,
): Promise<MessageRow[]> {
  requireTenantPermission(context, tenantId, 'conversation:read');
  const client = await getClient();
  await assertConversationAccess(client, tenantId, conversationId);
  const { data, error } = await client
    .from('messages')
    .select('*')
    .eq('tenant_id', tenantId)
    .eq('conversation_id', conversationId)
    .order('created_at', { ascending: true });
  if (error) fail(error);
  return data ?? [];
}

export async function sendMessage(
  context: AuthContext,
  conversationId: string,
  input: MessageInput,
): Promise<MessageRow> {
  requireTenantPermission(context, input.tenantId, 'message:write');
  const client = await getClient();
  await assertConversationAccess(client, input.tenantId, conversationId, true);

  const { data, error } = await client
    .from('messages')
    .insert({
      tenant_id: input.tenantId,
      conversation_id: conversationId,
      sender_id: context.userId,
      body: input.body,
    })
    .select('*')
    .single();
  if (error || !data) fail(error ?? new Error('no row returned'));

  await client
    .from('conversation_participants')
    .update({ last_read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .eq('user_id', context.userId);

  await appendAuditEvent({
    tenantId: input.tenantId,
    actorUserId: context.userId,
    action: 'message.sent',
    resourceType: 'conversation',
    resourceId: conversationId,
  });
  return data;
}

export async function markConversationRead(
  context: AuthContext,
  tenantId: string,
  conversationId: string,
): Promise<void> {
  requireTenantPermission(context, tenantId, 'conversation:read');
  const client = await getClient();
  await assertConversationAccess(client, tenantId, conversationId);
  const { error } = await client
    .from('conversation_participants')
    .update({ last_read_at: new Date().toISOString() })
    .eq('conversation_id', conversationId)
    .eq('user_id', context.userId);
  if (error) fail(error);
}
