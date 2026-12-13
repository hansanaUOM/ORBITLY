import type { FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';

import { isNonEmptyString, isRecord, parseAuthUser, parseSession } from '@/features/auth/auth-parsers';
import { saveSession } from '@/features/auth/session-storage';
import type { AuthUser, Session } from '@/features/auth/types';
import type { RegistrationValues } from '@/features/auth/validation';
import { baseApi } from '@/services/api/base-api';

/** Temporary local base URL; T18 moves it to the central API config. Always absolute (D11). */
const DUMMYJSON_BASE_URL = 'https://dummyjson.com';

/** Token lifetime requested at login (DummyJSON default is also 60). */
export const SESSION_EXPIRES_IN_MINS = 60;

/*
 * SECURITY — RTK Query keeps endpoint *results* (and a query's arguments) in Redux state, so:
 * - No endpoint returns tokens or passwords: every result is a freshly built `AuthUser`.
 * - All three endpoints are **mutations**. A mutation's arguments (password, access token) are not
 *   written to Redux state — unlike a query, whose args are stored as `originalArgs` and in its
 *   cache key. That's why `getCurrentUser` (GET /auth/me) is a mutation, not a query.
 * - Raw responses and errors never leave the `queryFn`: errors are replaced by safe messages so a
 *   response body that echoes credentials (e.g. /users/add) can't reach state or the UI.
 * - Nothing here logs requests, responses, tokens or passwords.
 */

export type LoginRequest = {
  /** Sent exactly as given (the form may trim it before calling). */
  username: string;
  /** Sent exactly as typed — never trimmed or normalised. */
  password: string;
  expiresInMins?: number;
};

/** DummyJSON `POST /users/add` fields used by Orbitly's registration form. */
export type RegisterUserRequest = Omit<RegistrationValues, 'confirmPassword'>;

/** User-facing messages; never contain request or response values. */
export const AuthErrorMessages = {
  invalidCredentials: 'Incorrect username or password.',
  signInFailed: 'Sign-in failed. Please try again.',
  registrationRejected: 'Registration failed. Check your details and try again.',
  registrationUnavailable: 'Registration is unavailable right now. Please try again later.',
  sessionExpired: 'Your session has expired. Please sign in again.',
  profileUnavailable: 'Could not load your profile. Please try again.',
  network: 'Network request failed. Check your connection and try again.',
  timeout: 'The request timed out. Please try again.',
  invalidResponse: 'Unexpected response from the server. Please try again.',
  sessionNotSaved: "Signed in, but your session couldn't be saved on this device. Please try again.",
} as const;

const INVALID_RESPONSE_ERROR: FetchBaseQueryError = {
  status: 'CUSTOM_ERROR',
  error: AuthErrorMessages.invalidResponse,
};

const SESSION_NOT_SAVED_ERROR: FetchBaseQueryError = {
  status: 'CUSTOM_ERROR',
  error: AuthErrorMessages.sessionNotSaved,
};

/**
 * Extracts the safe, user-facing message from an auth mutation error (an `unwrap()` rejection).
 * Auth endpoints only ever produce `{ data: { message } }` or `{ error }` with safe text (see
 * `toSafeError`); anything else falls back to `fallback`.
 */
export function getAuthErrorMessage(error: unknown, fallback: string = AuthErrorMessages.signInFailed): string {
  if (isRecord(error)) {
    if (isRecord(error.data) && isNonEmptyString(error.data.message)) {
      return error.data.message;
    }
    if (typeof error.status === 'string' && isNonEmptyString(error.error)) {
      return error.error;
    }
  }
  return fallback;
}

/**
 * Replaces a raw RTK Query error with a safe one: the HTTP status is kept (T19 maps statuses to
 * app errors) but the server body is dropped and replaced by `{ message }`; parse errors (which
 * carry the raw response text) become a generic invalid-response error.
 */
function toSafeError(error: FetchBaseQueryError, messageForStatus: (status: number) => string): FetchBaseQueryError {
  if (typeof error.status === 'number') {
    return { status: error.status, data: { message: messageForStatus(error.status) } };
  }
  if (error.status === 'FETCH_ERROR') {
    return { status: 'FETCH_ERROR', error: AuthErrorMessages.network };
  }
  if (error.status === 'TIMEOUT_ERROR') {
    return { status: 'TIMEOUT_ERROR', error: AuthErrorMessages.timeout };
  }
  return INVALID_RESPONSE_ERROR;
}

const loginErrorMessage = (status: number) =>
  status === 400 || status === 401 ? AuthErrorMessages.invalidCredentials : AuthErrorMessages.signInFailed;

const registrationErrorMessage = (status: number) =>
  status >= 500 ? AuthErrorMessages.registrationUnavailable : AuthErrorMessages.registrationRejected;

const currentUserErrorMessage = (status: number) =>
  status === 401 || status === 403 ? AuthErrorMessages.sessionExpired : AuthErrorMessages.profileUnavailable;

/** The `baseQuery` RTK Query passes to a `queryFn` (fetchBaseQuery under the hood). */
type RequestFn = (
  args: FetchArgs
) => PromiseLike<{ data?: unknown; error?: FetchBaseQueryError }> | { data?: unknown; error?: FetchBaseQueryError };

/**
 * Performs `POST /auth/login` and returns the validated session **privately** (tokens + profile).
 * The tokens stay inside the login `queryFn`; only `session.user` becomes RTK Query data.
 */
async function requestLoginSession(
  request: RequestFn,
  { username, password, expiresInMins = SESSION_EXPIRES_IN_MINS }: LoginRequest
): Promise<{ session: Session } | { error: FetchBaseQueryError }> {
  const result = await request({
    url: `${DUMMYJSON_BASE_URL}/auth/login`,
    method: 'POST',
    body: { username, password, expiresInMins },
  });
  if (result.error) {
    return { error: toSafeError(result.error, loginErrorMessage) };
  }
  const session = parseSession(result.data, { flat: true });
  return session ? { session } : { error: INVALID_RESPONSE_ERROR };
}

export const authApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** Signs in with DummyJSON. Result: the user's profile only (never tokens). */
    login: build.mutation<AuthUser, LoginRequest>({
      async queryFn(credentials, _api, _extraOptions, baseQuery) {
        const result = await requestLoginSession(baseQuery, credentials);
        if ('error' in result) {
          return { error: result.error };
        }
        // The tokens go straight to SecureStore here and never leave this function. A successful
        // HTTP login is not a successful app login until the session is saved: if saving fails
        // (SecureStorageError), the mutation fails and the user stays signed out.
        try {
          await saveSession(result.session);
        } catch {
          return { error: SESSION_NOT_SAVED_ERROR };
        }
        return { data: result.session.user };
      },
    }),

    /**
     * DummyJSON registration is SIMULATED: `POST /users/add` returns a new user (with an id) but
     * does not persist it — that user cannot log in — and the response echoes the password. Only a
     * rebuilt `AuthUser` is returned; no session is created and the user is not signed in.
     */
    registerUser: build.mutation<AuthUser, RegisterUserRequest>({
      async queryFn({ firstName, lastName, username, email, password }, _api, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: `${DUMMYJSON_BASE_URL}/users/add`,
          method: 'POST',
          body: { firstName, lastName, username, email, password },
        });
        if (result.error) {
          return { error: toSafeError(result.error, registrationErrorMessage) };
        }
        const user = parseAuthUser(result.data);
        return user ? { data: user } : { error: INVALID_RESPONSE_ERROR };
      },
    }),

    /**
     * `GET /auth/me` with `Authorization: Bearer <accessToken>`. A mutation (not a query) so the
     * token argument is never stored in Redux state or a cache key. Result: profile only.
     */
    getCurrentUser: build.mutation<AuthUser, string>({
      async queryFn(accessToken, _api, _extraOptions, baseQuery) {
        const result = await baseQuery({
          url: `${DUMMYJSON_BASE_URL}/auth/me`,
          method: 'GET',
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (result.error) {
          return { error: toSafeError(result.error, currentUserErrorMessage) };
        }
        const user = parseAuthUser(result.data);
        return user ? { data: user } : { error: INVALID_RESPONSE_ERROR };
      },
    }),
  }),
});

export const { useLoginMutation, useRegisterUserMutation, useGetCurrentUserMutation } = authApi;
