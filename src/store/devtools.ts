import type { Action } from '@reduxjs/toolkit';

/**
 * RTK Query mutation arguments are NOT kept in Redux state, but they ARE carried on the dispatched
 * thunk actions (`meta.arg.originalArgs` on `api/executeMutation/pending|fulfilled|rejected`).
 * For these endpoints the arguments are secrets (passwords, access tokens), so they are redacted
 * before any Redux DevTools monitor can display them. Reducers still receive the real action.
 */
export const SENSITIVE_ENDPOINTS: readonly string[] = ['login', 'registerUser', 'getCurrentUser', 'refreshSession'];

export const REDACTED = '[redacted]';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

/** `configureStore({ devTools: { actionSanitizer } })` hook: returns a redacted copy when needed. */
export function redactSensitiveActionArgs<A extends Action>(action: A): A {
  const meta: unknown = (action as Action & { meta?: unknown }).meta;
  if (!isRecord(meta) || !isRecord(meta.arg)) {
    return action;
  }
  const { arg } = meta;
  if (typeof arg.endpointName !== 'string' || !SENSITIVE_ENDPOINTS.includes(arg.endpointName)) {
    return action;
  }
  // Shallow copies only: the original action object is left untouched for the reducers.
  return { ...action, meta: { ...meta, arg: { ...arg, originalArgs: REDACTED } } };
}
