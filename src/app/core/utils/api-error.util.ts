import { HttpErrorResponse } from '@angular/common/http';
import { ApiError, ApiErrorResponse, ProblemDetails } from '@core/auth/auth.models';

export function toApiErrorResponse(errorResponse: unknown): ApiErrorResponse {
  if (isApiErrorResponse(errorResponse)) {
    return errorResponse;
  }

  if (errorResponse instanceof HttpErrorResponse) {
    const body: unknown = errorResponse.error;
    const retryAfterSeconds = getRetryAfterSeconds(errorResponse);
    const correlationId = readCorrelationId(errorResponse);

    if (isProblemDetails(body)) {
      const errors = toFieldErrors(body.errors);
      const status = body.status ?? errorResponse.status;
      const detail = clean(body.detail);
      const title = clean(body.title);
      const candidate = detail || title;

      const message =
        firstError(errors) ??
        (status === 429 || isGenericMessage(candidate, status)
          ? statusMessage(status, retryAfterSeconds)
          : candidate);

      return {
        message,
        title,
        detail,
        status,
        code: body.code,
        correlationId: body.correlationId ?? body.traceId ?? correlationId,
        retryAfterSeconds,
        errors,
        extensions: readExtensions(body),
      };
    }

    if (typeof body === 'string' && body.trim() && !looksLikeHtml(body)) {
      return {
        message: body.trim(),
        status: errorResponse.status,
        correlationId,
        retryAfterSeconds,
      };
    }

    return {
      message: statusMessage(errorResponse.status, retryAfterSeconds),
      status: errorResponse.status,
      correlationId,
      retryAfterSeconds,
    };
  }

  if (errorResponse instanceof Error && errorResponse.message) {
    return { message: errorResponse.message };
  }

  return { message: 'Something went wrong.' };
}

export function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (!value || typeof value !== 'object' || !('message' in value)) {
    return false;
  }

  const prototype = Object.getPrototypeOf(value);
  return (
    (prototype === Object.prototype || prototype === null) && typeof value.message === 'string'
  );
}

export function getRetryAfterSeconds(errorResponse: HttpErrorResponse): number | null {
  const raw = errorResponse.headers.get('Retry-After');
  if (!raw) {
    return null;
  }

  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.ceil(seconds);
  }

  const date = Date.parse(raw);
  if (Number.isNaN(date)) {
    return null;
  }

  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

export function statusMessage(status: number, retryAfterSeconds: number | null = null): string {
  switch (status) {
    case 0:
      return 'Network error. Check your connection and try again.';
    case 400:
      return 'Please check the form and try again.';
    case 401:
      return 'Your session has expired. Please sign in again.';
    case 403:
      return 'You do not have permission to do that.';
    case 404:
      return "We couldn't find what you were looking for.";
    case 409:
      return 'This record was changed by someone else. Refresh and try again.';
    case 423:
      return 'This account or record is locked. Refresh and try again later.';
    case 428:
      return 'This record changed since you opened it. Refresh and try again.';
    case 429:
      return retryAfterSeconds === null
        ? 'Too many requests. Please wait a moment and try again.'
        : `Too many requests. Try again in ${retryAfterSeconds} second${retryAfterSeconds === 1 ? '' : 's'}.`;
    case 499:
      return 'The request was cancelled.';
    case 500:
      return 'Something went wrong on the server. Please try again.';
    case 502:
    case 503:
      return 'The server is temporarily unavailable. Please try again.';
    case 504:
      return 'The server took too long to respond. Please try again.';
    default:
      return `Request failed (${status}).`;
  }
}

function isProblemDetails(body: unknown): body is ProblemDetails {
  if (!body || typeof body !== 'object') {
    return false;
  }

  const candidate = body as Record<string, unknown>;
  return (
    'detail' in candidate ||
    'title' in candidate ||
    'errors' in candidate ||
    'code' in candidate
  );
}

const PROBLEM_KEYS = new Set([
  'type',
  'title',
  'status',
  'detail',
  'instance',
  'errors',
  'code',
  'correlationId',
  'traceId',
]);

function readExtensions(body: ProblemDetails): Readonly<Record<string, unknown>> | undefined {
  const entries = Object.entries(body as Record<string, unknown>).filter(
    ([key]) => !PROBLEM_KEYS.has(key),
  );
  return entries.length ? Object.fromEntries(entries) : undefined;
}

function toFieldErrors(errors: Record<string, string[]> | undefined): ApiError[] | undefined {
  if (!errors) {
    return undefined;
  }

  const mapped = Object.entries(errors).map(([field, messages]) => ({
    field,
    message: messages[0] ?? field,
  }));

  return mapped.length ? mapped : undefined;
}

function firstError(errors: ApiError[] | undefined): string | null {
  return errors?.[0]?.message ?? null;
}

function clean(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function looksLikeHtml(value: string): boolean {
  return /^\s*</.test(value);
}

function isGenericMessage(message: string, status: number): boolean {
  if (!message) {
    return true;
  }

  const normalized = message.toLowerCase();
  return (
    normalized === `request failed (${status}).`.toLowerCase() ||
    GENERIC_MESSAGES.has(normalized) ||
    normalized === statusMessage(status, null).toLowerCase()
  );
}

const GENERIC_MESSAGES = new Set(
  [
    'bad request',
    'unauthorized',
    '401 unauthorized',
    'forbidden',
    '403 forbidden',
    'not found',
    'conflict',
    'precondition required',
    'too many requests',
    'server error',
    'one or more validation errors occurred.',
    'an unexpected error occurred.',
  ].map((message) => message.toLowerCase()),
);

function readCorrelationId(errorResponse: HttpErrorResponse): string | undefined {
  return (
    errorResponse.headers.get('x-correlation-id') ??
    errorResponse.headers.get('x-request-id') ??
    undefined
  );
}
