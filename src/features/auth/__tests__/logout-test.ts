import * as SecureStore from 'expo-secure-store';

import { authApi } from '@/features/auth/api/auth-api';
import { logOut } from '@/features/auth/logout';
import { restoreSession } from '@/features/auth/session-restore';
import { SESSION_STORAGE_KEY } from '@/features/auth/session-storage';
import type { AuthUser, Session } from '@/features/auth/types';
import { baseApi } from '@/services/api/base-api';
import { setupStore, type AppStore } from '@/store';
import { resetSecureStoreMock, type SecureStoreMock } from '@/test-utils/secure-store-mock';

jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
const secureStore = SecureStore as unknown as SecureStoreMock;

const ACCESS_TOKEN = 'eyJhbGciOi.access-token-payload.sig';
const user: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: 'https://dummyjson.com/icon/emilys/128',
};
const session: Session = { accessToken: ACCESS_TOKEN, refreshToken: 'eyJhbGciOi.refresh.sig', user };

/** Holds SecureStore's next delete until `release()` is called. */
function holdNextDelete() {
  let release: () => void = () => undefined;
  secureStore.deleteItemAsync.mockImplementationOnce(
    (key) =>
      new Promise((resolve) => {
        release = () => {
          secureStore.__entries.delete(key);
          resolve();
        };
      })
  );
  return () => release();
}

let store: AppStore;
let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  resetSecureStoreMock(secureStore);
  secureStore.__entries.set(SESSION_STORAGE_KEY, JSON.stringify(session));
  store = setupStore({ auth: { status: 'signedIn', user } });
  fetchSpy = jest.spyOn(globalThis, 'fetch');
});

afterEach(async () => {
  store.dispatch(baseApi.util.resetApiState());
  fetchSpy.mockRestore();
  // RTK's autoBatchEnhancer notifies via requestAnimationFrame (setTimeout(0) in Jest).
  await new Promise((resolve) => setTimeout(resolve, 0));
});

describe('logOut', () => {
  it('deletes the saved session from SecureStore, then signs out with no user left in Redux', async () => {
    const result = await store.dispatch(logOut());

    expect(logOut.fulfilled.match(result)).toBe(true);
    expect(secureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_STORAGE_KEY);
    expect(secureStore.__entries.has(SESSION_STORAGE_KEY)).toBe(false);
    expect(store.getState().auth).toEqual({ status: 'signedOut', user: null });
  });

  it('stays signed in until the SecureStore deletion has finished', async () => {
    const release = holdNextDelete();

    const pending = store.dispatch(logOut());
    await Promise.resolve();

    expect(secureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
    expect(store.getState().auth).toEqual({ status: 'signedIn', user }); // not signed out yet

    release();
    await pending;
    expect(store.getState().auth.status).toBe('signedOut');
  });

  it('resets the RTK Query cache after a successful logout', async () => {
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify(user), { status: 200, headers: { 'Content-Type': 'application/json' } })
    );
    await store.dispatch(authApi.endpoints.getCurrentUser.initiate(ACCESS_TOKEN));
    expect(Object.keys(store.getState().api.mutations)).not.toHaveLength(0);

    await store.dispatch(logOut());

    expect(store.getState().api.mutations).toEqual({});
    expect(store.getState().api.queries).toEqual({});
    expect(JSON.stringify(store.getState())).not.toContain('emily.johnson');
  });

  it('keeps the user signed in and the API cache intact when SecureStore cannot delete the session', async () => {
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify(user), { status: 200, headers: { 'Content-Type': 'application/json' } })
    );
    await store.dispatch(authApi.endpoints.getCurrentUser.initiate(ACCESS_TOKEN));
    const apiBefore = store.getState().api;
    secureStore.deleteItemAsync.mockRejectedValueOnce(new Error('Keystore unavailable'));

    const result = await store.dispatch(logOut());

    expect(logOut.rejected.match(result)).toBe(true);
    // Only a safe reason code — no storage key, native message or stack.
    expect(result.payload).toBe('sessionNotCleared');
    expect(JSON.stringify(result)).not.toContain('Keystore');
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(store.getState().api).toBe(apiBefore);
    expect(secureStore.__entries.has(SESSION_STORAGE_KEY)).toBe(true);
  });

  it('can be retried after a failed deletion', async () => {
    secureStore.deleteItemAsync.mockRejectedValueOnce(new Error('Keystore unavailable'));
    await store.dispatch(logOut());
    expect(store.getState().auth.status).toBe('signedIn');

    const retry = await store.dispatch(logOut());

    expect(logOut.fulfilled.match(retry)).toBe(true);
    expect(store.getState().auth).toEqual({ status: 'signedOut', user: null });
    expect(secureStore.__entries.has(SESSION_STORAGE_KEY)).toBe(false);
  });

  it('runs only one deletion when logout is requested again while one is in progress', async () => {
    const release = holdNextDelete();

    const first = store.dispatch(logOut());
    const second = await store.dispatch(logOut());

    expect(logOut.rejected.match(second) && second.meta.condition).toBe(true); // skipped
    release();
    await first;
    expect(secureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
    expect(store.getState().auth.status).toBe('signedOut');
  });

  it('does nothing when no one is signed in', async () => {
    store = setupStore({ auth: { status: 'signedOut', user: null } });

    await store.dispatch(logOut());

    expect(secureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('leaves nothing to restore: a fresh launch afterwards stays signed out', async () => {
    await store.dispatch(logOut());

    const relaunched = setupStore(); // starts in `restoring`, like a cold start
    await relaunched.dispatch(restoreSession());

    expect(relaunched.getState().auth).toEqual({ status: 'signedOut', user: null });
    expect(secureStore.__entries.size).toBe(0);
  });
});
