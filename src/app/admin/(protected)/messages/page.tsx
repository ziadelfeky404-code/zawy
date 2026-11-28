'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Archive, Check } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import type { TranslationKey } from '@/i18n';
import type { ContactMessage, MessageStatus } from '@/types/supabase';

export const dynamic = 'force-dynamic';

const messageStatusKeys: Record<string, TranslationKey> = {
  new: 'admin.status.new',
  read: 'admin.status.read',
  archived: 'admin.status.archived',
};

const inquiryKeys: Record<string, TranslationKey> = {
  request: 'form.inquiry.request',
  investment: 'form.inquiry.investment',
  product: 'form.inquiry.product',
  other: 'form.inquiry.other',
};

export default function MessagesPage() {
  const { t, formatDate } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<MessageStatus | 'all'>('all');
  const [error, setError] = useState('');

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('contact_messages')
      .select('*')
      .order('created_at', { ascending: false });

    if (filter !== 'all') query = query.eq('status', filter);

    const { data, error: fetchError } = await query;
    if (fetchError) {
      setError(t('admin.messages.loadError'));
    } else {
      setMessages(data || []);
    }
    setLoading(false);
  }, [filter, supabase, t]);

  useEffect(() => {
    void fetchMessages();
  }, [fetchMessages]);

  const handleStatusChange = async (id: string, status: MessageStatus) => {
    const { error: updateError } = await supabase
      .from('contact_messages')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (updateError) {
      setError(t('admin.messages.updateError'));
      return;
    }
    void fetchMessages();
  };

  return (
    <div>
      <div aria-live="polite" aria-atomic="true">
        {error && (
          <p role="alert" className="mb-4 text-sm text-red-700 bg-red-50 p-3 rounded-lg">
            {error}
          </p>
        )}
      </div>
      <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
        <h1 className="text-2xl font-bold">{t('admin.messages.title')}</h1>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={filter === 'all' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter('all')}
          >
            {t('admin.filter.all')}
          </Button>
          <Button
            type="button"
            variant={filter === 'new' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter('new')}
          >
            {t('admin.filter.new')}
          </Button>
          <Button
            type="button"
            variant={filter === 'read' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setFilter('read')}
          >
            {t('admin.filter.read')}
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center" role="status">
              {t('admin.loading')}
            </div>
          ) : messages.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">{t('admin.noMessages')}</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin.table.status')}</TableHead>
                  <TableHead>{t('admin.table.name')}</TableHead>
                  <TableHead>{t('admin.table.email')}</TableHead>
                  <TableHead>{t('admin.table.inquiryType')}</TableHead>
                  <TableHead>{t('admin.table.date')}</TableHead>
                  <TableHead>{t('admin.table.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {messages.map((message) => (
                  <TableRow key={message.id}>
                    <TableCell>
                      <Badge variant={message.status === 'new' ? 'default' : 'secondary'}>
                        {message.status
                          ? t(messageStatusKeys[message.status] ?? 'admin.status.new')
                          : '-'}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">{message.full_name}</TableCell>
                    <TableCell dir="ltr" lang="en">{message.email}</TableCell>
                    <TableCell>
                      {message.inquiry_type
                        ? t(inquiryKeys[message.inquiry_type] ?? 'form.inquiry.other')
                        : '-'}
                    </TableCell>
                    <TableCell>{formatDate(message.created_at)}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {message.status === 'new' && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t('admin.messages.markRead')}
                            onClick={() => handleStatusChange(message.id, 'read')}
                          >
                            <Check className="w-4 h-4 text-green-600" aria-hidden="true" />
                          </Button>
                        )}
                        {message.status !== 'archived' && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={t('admin.messages.archive')}
                            onClick={() => handleStatusChange(message.id, 'archived')}
                          >
                            <Archive className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
