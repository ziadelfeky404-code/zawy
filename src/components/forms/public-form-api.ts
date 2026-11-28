/** Pure helpers for the local API envelope shared by public forms. */

export type ApiErrorBody = {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, string>;
  };
};

export type ApiSuccessBody = { message?: string };

export function parseApiError(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const message = (payload as ApiErrorBody).error?.message;
    if (typeof message === 'string' && message.length > 0) return message;
  }
  return fallback;
}

export function parseApiFieldErrors(payload: unknown): Record<string, string> {
  if (!payload || typeof payload !== 'object') return {};
  const details = (payload as ApiErrorBody).error?.details;
  if (!details || typeof details !== 'object' || Array.isArray(details)) return {};

  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(details)) {
    if (typeof value === 'string' && value.length > 0) result[key] = value;
  }
  return result;
}

export function parseApiSuccessMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === 'object') {
    const message = (payload as ApiSuccessBody).message;
    if (typeof message === 'string' && message.length > 0) return message;
  }
  return fallback;
}
