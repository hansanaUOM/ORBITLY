import type { SerializedError } from '@reduxjs/toolkit';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

/**
 * Small, safe, UI-ready error (T19). Produced from any RTK Query / thunk failure by `toAppError`.
 * `message` is always one of the fixed `AppErrorMessages` — never server text, response bodies,
 * URLs, headers, tokens or stack traces — so it can be shown to users as is.
 */
export type AppErrorKind =
  | 'network' // no connection / request couldn't be sent (FETCH_ERROR)
  | 'timeout' // no answer within REQUEST_TIMEOUT_MS (TIMEOUT_ERROR, HTTP 408)
  | 'unauthorized' // HTTP 401
  | 'forbidden' // HTTP 403
  | 'not-found' // HTTP 404 / 410
  | 'rate-limited' // HTTP 429 (e.g. NASA DEMO_KEY limits)
  | 'server' // HTTP 5xx
  | 'client' // other HTTP 4xx
  | 'invalid-response' // body couldn't be parsed (PARSING_ERROR)
  | 'unknown'; // anything else (custom/serialized/unexpected errors)

export type AppError = {
  readonly kind: AppErrorKind;
  readonly message: string;
};

export const AppErrorMessages: Readonly<Record<AppErrorKind, string>> = {
  network: "Can't reach the server. Check your internet connection and try again.",
  timeout: 'The server took too long to respond. Please try again.',
  unauthorized: 'Your session has expired. Please sign in again.',
  forbidden: "You don't have access to this content.",
  'not-found': "This content couldn't be found.",
  'rate-limited': 'Too many requests right now. Please wait a moment and try again.',
  server: 'The server is having problems right now. Please try again later.',
  client: "The request couldn't be completed. Please try again.",
  'invalid-response': 'Received an unexpected response from the server. Please try again.',
  unknown: 'Something went wrong. Please try again.',
};

const appError = (kind: AppErrorKind): AppError => ({ kind, message: AppErrorMessages[kind] });

function fromHttpStatus(status: number): AppError {
  if (status === 401) return appError('unauthorized');
  if (status === 403) return appError('forbidden');
  if (status === 404 || status === 410) return appError('not-found');
  if (status === 408) return appError('timeout');
  if (status === 429) return appError('rate-limited');
  if (status >= 500 && status <= 599) return appError('server');
  if (status >= 400 && status <= 499) return appError('client');
  return appError('unknown'); // 1xx/2xx/3xx treated as errors by a custom validateStatus, or nonsense
}

function fromFetchBaseQueryError(error: FetchBaseQueryError): AppError {
  if (typeof error.status === 'number') {
    return fromHttpStatus(error.status);
  }
  switch (error.status) {
    case 'FETCH_ERROR':
      return appError('network');
    case 'TIMEOUT_ERROR':
      return appError('timeout');
    case 'PARSING_ERROR':
      // `data` holds the raw response text and `error` the parser message: both are dropped.
      return appError('invalid-response');
    case 'CUSTOM_ERROR':
      // Produced by a `queryFn`; its text isn't guaranteed to be user-safe, so it isn't reused.
      return appError('unknown');
    default: {
      // Compile-time exhaustiveness: a new RTK error variant must be handled above.
      const unhandled: never = error;
      void unhandled;
      return appError('unknown');
    }
  }
}

function fromSerializedError(error: SerializedError): AppError {
  // `message`/`stack` may contain internal details, so only the error *name* is inspected.
  if (error.name === 'TimeoutError') {
    return appError('timeout');
  }
  return appError('unknown');
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/**
 * Maps an RTK Query error (`FetchBaseQueryError`) or a thunk/mutation `SerializedError` to an
 * `AppError`. Pure: no logging, dispatching, navigation or I/O. Also tolerates `undefined` or
 * malformed values at runtime (→ `unknown`).
 */
export function toAppError(error: FetchBaseQueryError | SerializedError | undefined | null): AppError {
  if (!isRecord(error)) {
    return appError('unknown');
  }
  if ('status' in error) {
    const { status } = error as { status: unknown };
    if (
      typeof status === 'number' ||
      status === 'FETCH_ERROR' ||
      status === 'TIMEOUT_ERROR' ||
      status === 'PARSING_ERROR' ||
      status === 'CUSTOM_ERROR'
    ) {
      return fromFetchBaseQueryError(error as FetchBaseQueryError);
    }
    return appError('unknown');
  }
  return fromSerializedError(error as SerializedError);
}
