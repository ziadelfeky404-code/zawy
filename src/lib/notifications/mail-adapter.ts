import 'server-only';

export type MailDeliveryResult = {
  status: 'sent' | 'skipped' | 'failed';
  provider: string | null;
};

/**
 * Optional mail fallback. Without a configured webhook the adapter records a
 * skipped delivery rather than claiming an email was sent.
 */
export async function sendNotificationEmail(input: {
  userId: string;
  title: string;
  body: string;
}): Promise<MailDeliveryResult> {
  const webhook = process.env.NOTIFICATION_MAIL_WEBHOOK_URL;
  if (!webhook) return { status: 'skipped', provider: null };

  try {
    const response = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: input.userId,
        title: input.title,
        body: input.body,
      }),
    });
    return {
      status: response.ok ? 'sent' : 'failed',
      provider: 'webhook',
    };
  } catch {
    return { status: 'failed', provider: 'webhook' };
  }
}
