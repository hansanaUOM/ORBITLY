import { createAsyncThunk } from '@reduxjs/toolkit';

import { loadSession } from '@/features/auth/session-storage';
import type { AuthStatus, AuthUser } from '@/features/auth/types';

/** If SecureStore never answers, give up after this long and offer a retry (never an endless splash). */
export const RESTORE_TIMEOUT_MS = 10_000;

class RestoreTimeoutError extends Error {
  constructor() {
    super('Session restoration timed out.');
    this.name = 'RestoreTimeoutError';
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new RestoreTimeoutError()), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

type AuthSliceState = { auth: { status: AuthStatus } };

// SecureStore is a single, device-wide resource: concurrent restore requests share one read.
let inFlight: Promise<AuthUser | null> | null = null;

function readSavedUser(): Promise<AuthUser | null> {
  inFlight ??= withTimeout(loadSession(), RESTORE_TIMEOUT_MS)
    .then((session) => (session ? session.user : null))
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/**
 * Restores a saved session at launch — offline, no API calls (online validation is T17).
 *
 * - Saved, valid session → resolves with `session.user` only (tokens stay in SecureStore and never
 *   enter Redux, including this action's payload).
 * - No (or corrupt) session → resolves `null` (`loadSession` already deleted corrupt data).
 * - SecureStore failure or timeout → rejects (→ `restoreFailed`); the saved session is left as is.
 *
 * Runs only from `restoring` (launch) or `restoreFailed` (retry); dispatches made while signed in or
 * out are skipped, so a late call can't overwrite a normal login or logout. Concurrent dispatches
 * share a single SecureStore read (no duplicate restoration operations).
 */
export const restoreSession = createAsyncThunk<AuthUser | null, void, { state: AuthSliceState }>(
  'auth/restoreSession',
  () => readSavedUser(),
  {
    condition: (_arg, { getState }) => {
      const { status } = getState().auth;
      return status === 'restoring' || status === 'restoreFailed';
    },
  }
);
