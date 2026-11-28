import { NextResponse, type NextRequest } from 'next/server';
import {
  createRequestId,
  logStructured,
  sendErrorEvent,
} from '@/lib/observability/logger';
import {
  defaultLocale,
  getDictionary,
  isLocale,
  localeCookieName,
  translate,
  type Locale,
  type TranslationKey,
} from '@/i18n';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly messageKey: TranslationKey;
  readonly details?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    messageKey: TranslationKey,
    details?: Record<string, string>,
  ) {
    super(code);
    this.status = status;
    this.code = code;
    this.messageKey = messageKey;
    this.details = details;
  }
}

export function requestLocale(request: NextRequest): Locale {
  const cookie = request.cookies.get(localeCookieName)?.value;
  if (isLocale(cookie)) return cookie;

  const acceptLanguage = request.headers.get('accept-language') ?? '';
  return acceptLanguage.toLowerCase().startsWith('en') ? 'en' : defaultLocale;
}

function localizeDetails(
  details: Record<string, string> | undefined,
  locale: Locale,
): Record<string, string> | undefined {
  if (!details) return undefined;
  const dictionary = getDictionary(locale);
  return Object.fromEntries(
    Object.entries(details).map(([field, message]) => [
      field,
      Object.prototype.hasOwnProperty.call(dictionary, message)
        ? dictionary[message as TranslationKey]
        : message,
    ]),
  );
}

export function apiErrorResponse(error: unknown, locale: Locale) {
  const apiError =
    error instanceof ApiError
      ? error
      : new ApiError(500, 'internal_error', 'error.generic');
  const details = localizeDetails(apiError.details, locale);
  const requestId = createRequestId();
  const fields = {
    requestId,
    status: apiError.status,
    code: apiError.code,
  };
  logStructured(apiError.status >= 500 ? 'error' : 'warn', 'api.error', fields);
  if (apiError.status >= 500) void sendErrorEvent('api.error', fields);

  return NextResponse.json(
    {
      error: {
        code: apiError.code,
        message: translate(locale, apiError.messageKey),
        ...(details ? { details } : {}),
      },
    },
    {
      status: apiError.status,
      headers: { 'Cache-Control': 'no-store', 'X-Request-Id': requestId },
    },
  );
}

export function apiSuccess<T>(data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}
