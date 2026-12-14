import type { FetchBaseQueryError, FetchBaseQueryMeta } from '@reduxjs/toolkit/query';

/*
 * Error helpers for `queryFn` endpoints that call the shared `baseQuery` (pattern from T21,
 * CLAUDE.md §3.4b; first shared in T22). They keep every failure a `FetchBaseQueryError` that
 * `toAppError` maps to the right `AppError` kind, and never keep response bodies in Redux state.
 */

/**
 * A 2xx body that doesn't match the API contract. Reported as `PARSING_ERROR` (the body couldn't be
 * turned into the expected data) so `toAppError` gives `invalid-response`. The raw body is not kept.
 */
export function invalidResponseError(meta: FetchBaseQueryMeta | undefined, message: string): FetchBaseQueryError {
  return { status: 'PARSING_ERROR', originalStatus: meta?.response?.status ?? 200, data: '', error: message };
}

/**
 * Keeps the error kind but drops response bodies (never shown or stored; T19).
 * A non-JSON *error* body — e.g. a CDN's `text/plain` or HTML 5xx page — makes `fetchBaseQuery`
 * report `PARSING_ERROR`; its HTTP status is restored so `toAppError` reports e.g. a server error
 * rather than an invalid response. A non-JSON 2xx body is an invalid response.
 */
export function toSafeQueryError(
  error: FetchBaseQueryError,
  meta: FetchBaseQueryMeta | undefined,
  invalidResponseMessage: string
): FetchBaseQueryError {
  if (error.status === 'PARSING_ERROR') {
    return error.originalStatus >= 400
      ? { status: error.originalStatus, data: null }
      : invalidResponseError(meta, invalidResponseMessage);
  }
  if (typeof error.status === 'number') {
    return { status: error.status, data: null };
  }
  return error;
}
