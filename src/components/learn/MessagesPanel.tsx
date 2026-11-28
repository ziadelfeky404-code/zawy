'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { FormStatus, SelectField, TextareaField, TextField } from '@/components/forms/form-controls';
import type { FormPhase } from '@/components/forms/use-public-form';
import { parseApiError } from '@/components/forms/public-form-api';
import { useI18n } from '@/components/i18n-provider';
import { formatDate } from '@/i18n';
import type { TranslationKey } from '@/i18n';

type ConversationItem = { id: string; topic: string };
type MessageItem = { id: string; sender_id: string; body: string; created_at: string };
type Role = 'parent' | 'student' | 'teacher' | 'specialist' | 'admin';
type Status = { phase: FormPhase; message: string };

const ROLE_KEYS: Record<Role, TranslationKey> = {
  parent: 'connect.role.parent',
  student: 'connect.role.student',
  teacher: 'connect.role.teacher',
  specialist: 'connect.role.specialist',
  admin: 'connect.role.admin',
};

async function readPayload(response: Response): Promise<Record<string, unknown>> {
  return (await response.json().catch(() => ({}))) as Record<string, unknown>;
}

export function MessagesPanel({
  tenantId,
  conversations: initialConversations,
}: {
  tenantId: string;
  conversations: ConversationItem[];
}) {
  const { t, locale } = useI18n();
  const [conversations, setConversations] = useState(initialConversations);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [topic, setTopic] = useState('');
  const [participantId, setParticipantId] = useState('');
  const [role, setRole] = useState<Role>('parent');
  const [draft, setDraft] = useState('');
  const [createStatus, setCreateStatus] = useState<Status>({ phase: 'idle', message: '' });
  const [messageStatus, setMessageStatus] = useState<Status>({ phase: 'idle', message: '' });
  const [loadStatus, setLoadStatus] = useState<Status>({ phase: 'idle', message: '' });

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    const load = async () => {
      setLoadStatus({ phase: 'submitting', message: '' });
      try {
        const response = await fetch(
          `/api/v1/conversations/${selectedId}/messages?tenantId=${encodeURIComponent(tenantId)}`,
        );
        const payload = await readPayload(response);
        if (!response.ok) throw new Error(parseApiError(payload, t('connect.messages.loadFailed')));
        if (active) {
          setMessages((payload.messages as MessageItem[]) ?? []);
          setLoadStatus({ phase: 'idle', message: '' });
        }
        await fetch(`/api/v1/conversations/${selectedId}/read`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tenantId }),
        }).catch(() => undefined);
      } catch (error) {
        if (active) {
          setLoadStatus({
            phase: 'error',
            message: error instanceof Error ? error.message : t('connect.messages.loadFailed'),
          });
        }
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [selectedId, tenantId, t]);

  async function createConversation() {
    setCreateStatus({ phase: 'submitting', message: '' });
    try {
      const response = await fetch('/api/v1/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenantId,
          topic,
          participants: [{ userId: participantId, participantRole: role }],
        }),
      });
      const payload = await readPayload(response);
      if (!response.ok) {
        throw new Error(parseApiError(payload, t('error.generic')));
      }
      const conversation = payload.conversation as ConversationItem | undefined;
      if (conversation) {
        setConversations((current) => [conversation, ...current]);
        setSelectedId(conversation.id);
      }
      setTopic('');
      setParticipantId('');
      setCreateStatus({ phase: 'success', message: t('connect.messages.created') });
    } catch (error) {
      setCreateStatus({
        phase: 'error',
        message: error instanceof Error ? error.message : t('error.generic'),
      });
    }
  }

  async function sendMessage() {
    if (!selectedId) return;
    setMessageStatus({ phase: 'submitting', message: '' });
    try {
      const response = await fetch(`/api/v1/conversations/${selectedId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId, body: draft }),
      });
      const payload = await readPayload(response);
      if (!response.ok) {
        throw new Error(parseApiError(payload, t('connect.messages.sendFailed')));
      }
      const message = payload.message as MessageItem | undefined;
      if (message) setMessages((current) => [...current, message]);
      setDraft('');
      setMessageStatus({ phase: 'success', message: t('connect.messages.sent') });
    } catch (error) {
      setMessageStatus({
        phase: 'error',
        message: error instanceof Error ? error.message : t('connect.messages.sendFailed'),
      });
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="space-y-6">
        <Card>
          <CardContent className="space-y-4 pt-6">
            <h2 className="text-lg font-semibold">{t('connect.messages.title')}</h2>
            {conversations.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t('connect.messages.noConversations')}
              </p>
            ) : (
              <ul className="space-y-2">
                {conversations.map((conversation) => (
                  <li key={conversation.id}>
                    <Button
                      type="button"
                      variant={selectedId === conversation.id ? 'default' : 'ghost'}
                      className="w-full justify-start"
                      onClick={() => setSelectedId(conversation.id)}
                    >
                      {conversation.topic}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-4 pt-6">
            <h2 className="text-lg font-semibold">{t('connect.messages.create')}</h2>
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void createConversation();
              }}
            >
              <TextField
                id="conversation-topic"
                label={t('connect.messages.topic')}
                value={topic}
                onChange={(event) => setTopic(event.target.value)}
                required
              />
              <TextField
                id="conversation-participant"
                label={t('connect.messages.participantUserId')}
                dir="ltr"
                lang="en"
                value={participantId}
                onChange={(event) => setParticipantId(event.target.value)}
                required
              />
              <SelectField
                id="conversation-role"
                label={t('connect.messages.participantRole')}
                value={role}
                onChange={(event) => setRole(event.target.value as Role)}
                options={(Object.keys(ROLE_KEYS) as Role[]).map((key) => ({
                  value: key,
                  label: t(ROLE_KEYS[key]),
                }))}
              />
              <Button type="submit" disabled={createStatus.phase === 'submitting'}>
                {t('connect.messages.create')}
              </Button>
              <FormStatus phase={createStatus.phase} message={createStatus.message} />
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <h2 className="text-lg font-semibold">
            {conversations.find((item) => item.id === selectedId)?.topic ??
              t('connect.messages.selectConversation')}
          </h2>
          <FormStatus phase={loadStatus.phase} message={loadStatus.message} />
          {selectedId ? (
            <>
              <ul className="max-h-96 space-y-3 overflow-y-auto" aria-live="polite">
                {messages.map((message) => (
                  <li key={message.id} className="rounded-lg border p-3">
                    <p className="text-sm text-muted-foreground">
                      {formatDate(locale, message.created_at)}
                    </p>
                    <p dir="auto">{message.body}</p>
                  </li>
                ))}
              </ul>
              <form
                className="space-y-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void sendMessage();
                }}
              >
                <TextareaField
                  id="message-body"
                  label={t('connect.messages.message')}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  required
                />
                <Button type="submit" disabled={messageStatus.phase === 'submitting'}>
                  {t('connect.messages.send')}
                </Button>
                <FormStatus phase={messageStatus.phase} message={messageStatus.message} />
              </form>
            </>
          ) : (
            <p className="text-muted-foreground">{t('connect.messages.selectConversation')}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
