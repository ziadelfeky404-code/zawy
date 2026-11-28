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
import { Check, X, Phone, Mail } from 'lucide-react';
import { useI18n } from '@/components/i18n-provider';
import type { TranslationKey } from '@/i18n';
import type { PilotRequest, PilotStatus } from '@/types/supabase';

export const dynamic = 'force-dynamic';

const statusKeys: Record<string, TranslationKey> = {
  new: 'admin.status.new',
  contacted: 'admin.status.contacted',
  approved: 'admin.status.approved',
  rejected: 'admin.status.rejected',
  completed: 'admin.status.completed',
};

export default function PilotRequestsPage() {
  const { t, formatDate } = useI18n();
  const supabase = useMemo(() => createClient(), []);
  const [requests, setRequests] = useState<PilotRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    const { data, error: fetchError } = await supabase
      .from('pilot_requests')
      .select('*')
      .order('created_at', { ascending: false });
    if (fetchError) {
      setError(t('admin.pilotRequests.loadError'));
    } else {
      setRequests(data || []);
    }
    setLoading(false);
  }, [supabase, t]);

  useEffect(() => {
    void fetchRequests();
  }, [fetchRequests]);

  const handleStatusChange = async (id: string, status: PilotStatus) => {
    const { error: updateError } = await supabase
      .from('pilot_requests')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (updateError) {
      setError(t('admin.pilotRequests.updateError'));
      return;
    }
    void fetchRequests();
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
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">{t('admin.pilotRequests.title')}</h1>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center" role="status">
              {t('admin.loading')}
            </div>
          ) : requests.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              {t('admin.noPilotRequests')}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin.table.status')}</TableHead>
                  <TableHead>{t('admin.table.organization')}</TableHead>
                  <TableHead>{t('admin.table.contactPerson')}</TableHead>
                  <TableHead>{t('admin.table.email')}</TableHead>
                  <TableHead>{t('admin.table.phone')}</TableHead>
                  <TableHead>{t('admin.table.date')}</TableHead>
                  <TableHead>{t('admin.table.actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => (
                  <TableRow key={request.id}>
                    <TableCell>
                      <Badge
                        variant={
                          request.status === 'new' || request.status === 'approved'
                            ? 'default'
                            : request.status === 'rejected'
                              ? 'destructive'
                              : 'secondary'
                        }
                      >
                        {request.status
                          ? t(statusKeys[request.status] ?? 'admin.status.new')
                          : '-'}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-medium">{request.organization_name}</TableCell>
                    <TableCell>{request.contact_person}</TableCell>
                    <TableCell dir="ltr" lang="en">
                      <a
                        href={`mailto:${request.email}`}
                        className="flex items-center gap-1 text-primary hover:underline"
                      >
                        <Mail className="w-4 h-4" aria-hidden="true" />
                        {request.email}
                      </a>
                    </TableCell>
                    <TableCell dir="ltr" lang="en">
                      {request.phone ? (
                        <a
                          href={`tel:${request.phone.replace(/\s/g, '')}`}
                          className="flex items-center gap-1 text-primary hover:underline"
                        >
                          <Phone className="w-4 h-4" aria-hidden="true" />
                          {request.phone}
                        </a>
                      ) : (
                        '-'
                      )}
                    </TableCell>
                    <TableCell>{formatDate(request.created_at)}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {request.status === 'new' && (
                          <>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={t('admin.pilotRequests.markContacted')}
                              onClick={() => handleStatusChange(request.id, 'contacted')}
                            >
                              <Check className="w-4 h-4 text-green-600" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={t('admin.pilotRequests.reject')}
                              onClick={() => handleStatusChange(request.id, 'rejected')}
                            >
                              <X className="w-4 h-4 text-red-600" aria-hidden="true" />
                            </Button>
                          </>
                        )}
                        {request.status === 'contacted' && (
                          <>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={t('admin.pilotRequests.approve')}
                              onClick={() => handleStatusChange(request.id, 'approved')}
                            >
                              <Check className="w-4 h-4 text-green-600" aria-hidden="true" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={t('admin.pilotRequests.reject')}
                              onClick={() => handleStatusChange(request.id, 'rejected')}
                            >
                              <X className="w-4 h-4 text-red-600" aria-hidden="true" />
                            </Button>
                          </>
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
