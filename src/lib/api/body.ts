import type { ZodError, ZodType } from 'zod';
import { ApiError } from './errors';

const MAX_API_BODY_BYTES = 64 * 1024;
const encoder = new TextEncoder();

function validationDetails(error: ZodError) {
  const details: Record<string, string> = {};
  for (const issue of error.issues) {
    details[issue.path.map(String).join('.') || 'body'] = issue.message;
  }
  return details;
}

/** Shared strict JSON parsing for authenticated LEARN API routes. */
export async function parseJsonBody<T>(request: Request, schema: ZodType<T>): Promise<T> {
  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (declaredLength > MAX_API_BODY_BYTES) {
    throw new ApiError(413, 'payload_too_large', 'error.payloadTooLarge');
  }

  const raw = await request.text();
  if (encoder.encode(raw).byteLength > MAX_API_BODY_BYTES) {
    throw new ApiError(413, 'payload_too_large', 'error.payloadTooLarge');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ApiError(400, 'invalid_json', 'error.invalidJson');
  }

  const result = schema.safeParse(parsed);
  if (!result.success) {
    throw new ApiError(400, 'validation_failed', 'error.validation', validationDetails(result.error));
  }
  return result.data;
}

export function parseQuery<T>(request: Request, schema: ZodType<T>): T {
  const params = Object.fromEntries(new URL(request.url).searchParams.entries());
  const result = schema.safeParse(params);
  if (!result.success) {
    throw new ApiError(400, 'validation_failed', 'error.validation', validationDetails(result.error));
  }
  return result.data;
}
