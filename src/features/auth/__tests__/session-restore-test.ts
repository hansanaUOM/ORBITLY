import * as SecureStore from 'expo-secure-store';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import { RESTORE_TIMEOUT_MS, restoreSession } from '@/features/auth/session-restore';
import { SESSION_STORAGE_KEY } from '@/features/auth/session-storage';
import type { AuthUser, Session } from '@/features/auth/types';
import { setupStore, type AppStore } from '@/store';
import { resetSecureStoreMock, type SecureStoreMock } from '@/test-utils/secure-store-mock';

jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
const secureStore = SecureStore as unknown as SecureStoreMock;

const ACCESS_TOKEN = 'eyJhbGciOi.access-token-payload.sig';
const REFRESH_TOKEN = 'eyJhbGciOi.refresh-token-payload.sig';
const user: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: 'https://dummyjson.com/icon/emilys/128',
};
const session: Session = { accessToken: ACCESS_TOKEN, refreshToken: REFRESH_TOKEN, user };

const saveStoredSession = () => secureStore.__entries.set(SESSION_STORAGE_KEY, JSON.stringify(session));

let store: AppStore;
let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  resetSecureStoreMock(secureStore);
  store = setupStore();
  fetchSpy = jest.spyOn(globalThis, 'fetch');
});

afterEach(() => {
  fetchSpy.mockRestore();
  jest.useRealTimers();
});

describe('restoreSession', () => {
  it('starts in the restoring state', () => {
    expect(store.getState().auth).toEqual({ status: 'restoring', user: null });
  });

  it('restores the saved user from SecureStore and signs in, without any network request', async () => {
    saveStoredSession();

    const action = await store.dispatch(restoreSession());

    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(secureStore.getItemAsync).toHaveBeenCalledWith('orbitly.session');
    expect(fetchSpy).not.toHaveBeenCalled(); // offline-safe: no /auth/me, no refresh (T17)
    // Tokens appear neither in the Redux state nor in the dispatched action.
    expect(JSON.stringify(store.getState())).not.toContain(ACCESS_TOKEN);
    expect(JSON.stringify(store.getState())).not.toContain(REFRESH_TOKEN);
    expect(JSON.stringify(action)).not.toContain(ACCESS_TOKEN);
    expect(action.payload).toEqual(user);
  });

  it('does not save the session again or change it in storage', async () => {
    saveStoredSession();

    await store.dispatch(restoreSession());

    expect(secureStore.setItemAsync).not.toHaveBeenCalled();
    expect(secureStore.deleteItemAsync).not.toHaveBeenCalled();
    expect(JSON.parse(secureStore.__entries.get(SESSION_STORAGE_KEY) ?? 'null')).toEqual(session);
  });

  it('finishes as signed out when no session is saved', async () => {
    await store.dispatch(restoreSession());

    expect(store.getState().auth).toEqual({ status: 'signedOut', user: null });
  });

  it('finishes as signed out when the saved session is corrupt (deleted by loadSession)', async () => {
    secureStore.__entries.set(SESSION_STORAGE_KEY, '{"accessToken": ');

    await store.dispatch(restoreSession());

    expect(store.getState().auth.status).toBe('signedOut');
    expect(secureStore.__entries.has(SESSION_STORAGE_KEY)).toBe(false);
  });

  it('treats a SecureStore read failure as restoreFailed — not signed out — and keeps the session', async () => {
    saveStoredSession();
    secureStore.getItemAsync.mockRejectedValueOnce(new Error('Keystore unavailable'));

    const action = await store.dispatch(restoreSession());

    expect(restoreSession.rejected.match(action)).toBe(true);
    expect(store.getState().auth).toEqual({ status: 'restoreFailed', user: null });
    expect(secureStore.deleteItemAsync).not.toHaveBeenCalled();
    expect(secureStore.__entries.has(SESSION_STORAGE_KEY)).toBe(true);
    expect(JSON.stringify(store.getState())).not.toContain('Keystore');
  });

  it('can retry after a storage failure and then restore the session', async () => {
    saveStoredSession();
    secureStore.getItemAsync.mockRejectedValueOnce(new Error('Keystore unavailable'));
    await store.dispatch(restoreSession());
    expect(store.getState().auth.status).toBe('restoreFailed');

    const retry = store.dispatch(restoreSession());
    expect(store.getState().auth.status).toBe('restoring'); // retry in progress
    await retry;

    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
  });

  it('gives up after RESTORE_TIMEOUT_MS if SecureStore never answers (no endless splash)', async () => {
    jest.useFakeTimers();
    secureStore.getItemAsync.mockImplementationOnce(() => new Promise(() => undefined));

    const pending = store.dispatch(restoreSession());
    await jest.advanceTimersByTimeAsync(RESTORE_TIMEOUT_MS - 1);
    expect(store.getState().auth.status).toBe('restoring');

    await jest.advanceTimersByTimeAsync(1);
    await pending;
    expect(store.getState().auth.status).toBe('restoreFailed');
  });

  it.each([
    ['signed in', () => signedIn(user)],
    ['signed out', () => signedOut()],
  ])('does not run (or read storage) once the user is already %s', async (_label, action) => {
    saveStoredSession();
    store.dispatch(action());
    const before = store.getState().auth;

    await store.dispatch(restoreSession());

    expect(secureStore.getItemAsync).not.toHaveBeenCalled();
    expect(store.getState().auth).toEqual(before);
  });

  it('does not start a second storage read while a restoration is already running', async () => {
    saveStoredSession();

    const first = store.dispatch(restoreSession());
    const second = store.dispatch(restoreSession());
    await Promise.all([first, second]);

    expect(secureStore.getItemAsync).toHaveBeenCalledTimes(1);
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
  });
});
