import { createAsyncThunk } from '@reduxjs/toolkit';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

import { authApi } from '@/features/auth/api/auth-api';
import { isRecord } from '@/features/auth/auth-parsers';
import { logOut } from '@/features/auth/logout';
import { loadSession } from '@/features/auth/session-storage';
import type { AuthUser } from '@/features/auth/types';
import type { RootState } from '@/store';

/**
 * Result of an online session check (no tokens — safe to appear in the action payload):
 * - `valid`: `/auth/me` accepted the access token.
 * - `refreshed`: the access token had expired (401); new tokens were saved to SecureStore.
 * - `signedOut`: the refresh token was definitively rejected (401/403) and `logOut()` succeeded.
 * - `logoutFailed`: as `signedOut`, but SecureStore couldn't delete the session — still signed in.
 * - `kept`: the check couldn't be completed (offline, timeout, 5xx, unexpected response, storage
 *   problem); the local session is kept and will be checked again on the next launch.
 * - `stale`: the user logged out or a different session was saved while the check ran; its result
 *   is discarded.
 */
export type SessionValidationOutcome = 'valid' | 'refreshed' | 'signedOut' | 'logoutFailed' | 'kept' | 'stale';

const httpStatus = (error: unknown): number | undefined =>
  isRecord(error) && typeof error.status === 'number' ? error.status : undefined;

/*
 * Error classification (DummyJSON behaviour verified live on 2026-12-13):
 *
 * GET /auth/me
 *   200                      → valid
 *   401 ("Token Expired!")   → try a refresh  ← the ONLY status that triggers a refresh
 *   anything else            → keep the session. This includes network errors, timeouts, 5xx and
 *                              unexpected responses. DummyJSON answers a malformed/forged token
 *                              with 500 "invalid token", which is indistinguishable from an
 *                              outage, so it is deliberately not treated as a sign-out reason.
 * POST /auth/refresh
 *   200 + valid tokens saved → refreshed
 *   401 / 403                → definitive rejection ("Refresh token required" / "Invalid refresh
 *                              token", the latter also for an expired one) → logOut()
 *   anything else            → keep the session (network, timeout, 5xx, invalid body, save failure)
 */

/** True only for `/auth/me`'s "access token expired/invalid" answer. */
export const isAccessTokenRejected = (error: FetchBaseQueryError | unknown): boolean => httpStatus(error) === 401;

/** True only when DummyJSON definitively refuses the refresh token. */
export const isRefreshTokenRejected = (error: FetchBaseQueryError | unknown): boolean => {
  const status = httpStatus(error);
  return status === 401 || status === 403;
};

const isSessionChanged = (error: unknown): boolean =>
  isRecord(error) && isRecord(error.data) && error.data.code === 'sessionChanged';

let validationInProgress = false;

/**
 * Online session check, started after a successful T15 restore (never part of the restore itself,
 * so launch and the splash screen never wait for the network).
 *
 * Tokens are read from SecureStore inside this thunk and only passed to the auth mutations
 * (`track: false`, so not even their profile results stay in the RTK Query cache). Nothing is
 * written to Redux on success. A definitive rejection goes through `logOut()` — never `signedOut()`
 * directly — so the session is deleted first and a deletion failure keeps the user signed in.
 *
 * Races: the check is tied to the signed-in `user` object it started with. If the user logged out
 * (or out and in again) meanwhile, the result is discarded; `replaceSession` additionally refuses
 * to write refreshed tokens over a deleted or newer stored session.
 *
 * Runs only while signed in, and never twice at once.
 */
export const validateSession = createAsyncThunk<SessionValidationOutcome, void, { state: RootState }>(
  'auth/validateSession',
  async (_arg, { dispatch, getState }) => {
    validationInProgress = true;
    try {
      const startedFor: AuthUser | null = getState().auth.user;
      const isCurrent = () => getState().auth.status === 'signedIn' && getState().auth.user === startedFor;

      let session;
      try {
        session = await loadSession();
      } catch {
        return 'kept'; // SecureStore unavailable: nothing to validate with, keep the user signed in
      }
      if (!session || !startedFor || session.user.id !== startedFor.id || !isCurrent()) {
        return 'stale';
      }

      const me = await dispatch(authApi.endpoints.getCurrentUser.initiate(session.accessToken, { track: false }));
      if (!isCurrent()) {
        return 'stale';
      }
      if (!('error' in me)) {
        return 'valid';
      }
      if (!isAccessTokenRejected(me.error)) {
        return 'kept';
      }

      const refreshed = await dispatch(
        authApi.endpoints.refreshSession.initiate(
          { refreshToken: session.refreshToken, user: session.user },
          { track: false }
        )
      );
      if (!('error' in refreshed)) {
        return 'refreshed';
      }
      if (isSessionChanged(refreshed.error) || !isCurrent()) {
        return 'stale';
      }
      if (!isRefreshTokenRejected(refreshed.error)) {
        return 'kept';
      }

      const logout = await dispatch(logOut());
      if (logOut.fulfilled.match(logout)) {
        return 'signedOut';
      }
      // Skipped because the user is already logging out themselves → not our failure to report.
      return logout.meta.condition ? 'stale' : 'logoutFailed';
    } finally {
      validationInProgress = false;
    }
  },
  {
    condition: (_arg, { getState }) => !validationInProgress && getState().auth.status === 'signedIn',
  }
);
