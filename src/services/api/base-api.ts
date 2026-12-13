import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';

/**
 * Every request made through `baseApi` is aborted after this long and fails with
 * `{ status: 'TIMEOUT_ERROR' }` (→ `toAppError` kind `timeout`).
 *
 * 15 s: long enough for slow mobile connections and the occasional slow DummyJSON / NASA response,
 * short enough that an unresponsive server doesn't leave a spinner up indefinitely. In the
 * offline-first design a failed refresh falls back to cached content, so waiting longer gains
 * little. One value for all endpoints keeps behaviour predictable; an endpoint can still pass its
 * own `timeout` in its request args if a later task proves it necessary.
 */
export const REQUEST_TIMEOUT_MS = 15_000;

const isTimeoutReason = (reason: unknown): boolean =>
  typeof reason === 'object' && reason !== null && (reason as { name?: unknown }).name === 'TimeoutError';

/**
 * `fetch` wrapper that keeps timeouts recognisable on React Native.
 *
 * `fetchBaseQuery` reports `TIMEOUT_ERROR` only if `fetch` rejects with an error named
 * `TimeoutError`. React Native's `fetch` (the whatwg-fetch polyfill) rejects every aborted request
 * with `DOMException('Aborted', 'AbortError')` instead, which RTK would report as `FETCH_ERROR` —
 * indistinguishable from "offline". The abort *reason* is still on the request's signal (RN's
 * AbortSignal supports `reason`; RTK aborts with a `TimeoutError`), so it is restored here.
 */
export async function fetchPreservingTimeouts(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (error) {
    const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined);
    if (signal?.aborted && isTimeoutReason(signal.reason) && !isTimeoutReason(error)) {
      throw Object.assign(new Error('signal timed out'), { name: 'TimeoutError' });
    }
    throw error;
  }
}

/**
 * The single RTK Query API for Orbitly. Feature modules add their endpoints with
 * `baseApi.injectEndpoints(...)` (code-splitting pattern).
 *
 * Base URL decision (D11): Orbitly talks to several hosts (DummyJSON, Spaceflight News, NASA APOD),
 * so the base query has no `baseUrl` and every endpoint passes an **absolute https URL** built from
 * `@/services/config` (T18). RTK Query uses absolute URLs unchanged. Relative URLs have no meaning
 * in React Native (there is no page origin), so they must never be used. A future Orbitly backend
 * can replace these URLs per feature without changing screens or this file.
 *
 * Errors are RTK's `FetchBaseQueryError`; convert them for the UI with `toAppError` (`app-error.ts`).
 */
export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({ timeout: REQUEST_TIMEOUT_MS, fetchFn: fetchPreservingTimeouts }),
  endpoints: () => ({}),
});
