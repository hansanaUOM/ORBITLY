import * as SecureStore from 'expo-secure-store';

import { authApi } from '@/features/auth/api/auth-api';
import { signedIn } from '@/features/auth/auth-slice';
import { logOut } from '@/features/auth/logout';
import { SESSION_STORAGE_KEY } from '@/features/auth/session-storage';
import {
  isAccessTokenRejected,
  isRefreshTokenRejected,
  validateSession,
} from '@/features/auth/session-validation';
import type { AuthUser, Session } from '@/features/auth/types';
import { baseApi, REQUEST_TIMEOUT_MS } from '@/services/api/base-api';
import { setupStore, type AppStore } from '@/store';
import { resetSecureStoreMock, type SecureStoreMock } from '@/test-utils/secure-store-mock';

jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
const secureStore = SecureStore as unknown as SecureStoreMock;

const ME_URL = 'https://dummyjson.com/auth/me';
const REFRESH_URL = 'https://dummyjson.com/auth/refresh';

const OLD_ACCESS = 'eyJhbGciOi.old-access-token.sig';
const OLD_REFRESH = 'eyJhbGciOi.old-refresh-token.sig';
const NEW_ACCESS = 'eyJhbGciOi.new-access-token.sig';
const NEW_REFRESH = 'eyJhbGciOi.new-refresh-token.sig';
const ALL_TOKENS = [OLD_ACCESS, OLD_REFRESH, NEW_ACCESS, NEW_REFRESH];

const user: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: 'https://dummyjson.com/icon/emilys/128',
};
const session: Session = { accessToken: OLD_ACCESS, refreshToken: OLD_REFRESH, user };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// Real DummyJSON bodies (verified live 2026-12-13).
const meOk = () => json({ ...user, password: 'emilyspass', ssn: '000-00-0000' });
const meExpired = () => json({ message: 'Token Expired!' }, 401);
const meInvalidToken = () => json({ message: 'invalid token' }, 500);
const refreshOk = () => json({ accessToken: NEW_ACCESS, refreshToken: NEW_REFRESH });
const refreshInvalid = () => json({ message: 'Invalid refresh token' }, 403);
const refreshMissing = () => json({ message: 'Refresh token required' }, 401);
const networkDown = (): Promise<Response> => Promise.reject(new TypeError('Network request failed'));

type Responder = () => Response | Promise<Response>;

/** Routes fetch by URL; records each request (URL + parsed body) in order. */
function serve(routes: { me?: Responder; refresh?: Responder }) {
  const requests: { url: string; authorization: string | null; body: unknown }[] = [];
  fetchSpy.mockImplementation(async (input) => {
    const request = input as Request;
    const text = request.method === 'POST' ? await request.text() : '';
    requests.push({
      url: request.url,
      authorization: request.headers.get('Authorization'),
      body: text ? JSON.parse(text) : undefined,
    });
    const responder = request.url === ME_URL ? routes.me : request.url === REFRESH_URL ? routes.refresh : undefined;
    if (!responder) {
      throw new Error(`Unexpected request to ${request.url}`);
    }
    return responder();
  });
  return requests;
}

/** A responder that waits until `release()` is called. */
function held(responder: Responder) {
  let release: () => void = () => undefined;
  const respond: Responder = () =>
    new Promise<Response>((resolve, reject) => {
      release = () => {
        Promise.resolve()
          .then(responder)
          .then(resolve, reject);
      };
    });
  return { respond, release: () => release() };
}

const storedSession = (): Session | null => {
  const raw = secureStore.__entries.get(SESSION_STORAGE_KEY);
  return raw ? (JSON.parse(raw) as Session) : null;
};

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

let store: AppStore;
let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  resetSecureStoreMock(secureStore);
  secureStore.__entries.set(SESSION_STORAGE_KEY, JSON.stringify(session));
  store = setupStore({ auth: { status: 'signedIn', user } }); // as after a successful T15 restore
  fetchSpy = jest.spyOn(globalThis, 'fetch');
});

afterEach(async () => {
  store.dispatch(baseApi.util.resetApiState());
  fetchSpy.mockRestore();
  await flush();
});

function expectNoTokensInRedux() {
  const state = JSON.stringify(store.getState());
  ALL_TOKENS.forEach((token) => expect(state).not.toContain(token));
}

describe('validateSession — valid access token', () => {
  it('keeps the user signed in after /auth/me succeeds, without a refresh', async () => {
    const requests = serve({ me: meOk });

    const result = await store.dispatch(validateSession());

    expect(result.payload).toBe('valid');
    expect(requests).toEqual([{ url: ME_URL, authorization: `Bearer ${OLD_ACCESS}`, body: undefined }]);
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(storedSession()).toEqual(session); // untouched
    expect(secureStore.setItemAsync).not.toHaveBeenCalled();
    expect(store.getState().api.mutations).toEqual({}); // not even the profile stays cached
    expectNoTokensInRedux();
    expect(JSON.stringify(store.getState())).not.toContain('emilyspass'); // /auth/me echoes it
  });
});

describe('validateSession — expired access token (401)', () => {
  it('refreshes, saves the new tokens to SecureStore, and keeps the user signed in', async () => {
    const requests = serve({ me: meExpired, refresh: refreshOk });

    const result = await store.dispatch(validateSession());

    expect(result.payload).toBe('refreshed');
    expect(requests.map((request) => request.url)).toEqual([ME_URL, REFRESH_URL]);
    expect(requests[1].body).toEqual({ refreshToken: OLD_REFRESH, expiresInMins: 60 });
    expect(storedSession()).toEqual({ accessToken: NEW_ACCESS, refreshToken: NEW_REFRESH, user });
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expectNoTokensInRedux();
    expect(JSON.stringify(result)).not.toContain('eyJ'); // no token in the action either
  });

  it('reports the refresh as successful only after the new tokens are saved', async () => {
    serve({ me: meExpired, refresh: refreshOk });
    let finishSave: () => void = () => undefined;
    secureStore.setItemAsync.mockImplementationOnce(
      (key, value) =>
        new Promise<void>((resolve) => {
          finishSave = () => {
            secureStore.__entries.set(key, value);
            resolve();
          };
        })
    );
    let outcome: unknown = 'pending';

    const pending = store.dispatch(validateSession()).then((result) => {
      outcome = result.payload;
    });
    await waitUntil(() => secureStore.setItemAsync.mock.calls.length === 1);
    await flush();

    expect(outcome).toBe('pending'); // the save hasn't finished, so no success yet
    finishSave();
    await pending;
    expect(outcome).toBe('refreshed');
  });

  it.each([
    ['403 "Invalid refresh token" (invalid or expired)', refreshInvalid],
    ['401 "Refresh token required"', refreshMissing],
  ])('signs out through logOut() when the refresh token is rejected: %s', async (_name, refresh) => {
    serve({ me: meExpired, refresh });

    const result = await store.dispatch(validateSession());

    expect(result.payload).toBe('signedOut');
    expect(secureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_STORAGE_KEY);
    expect(storedSession()).toBeNull();
    expect(store.getState().auth).toEqual({ status: 'signedOut', user: null });
  });

  it('stays signed in until the SecureStore deletion of a rejected session has finished', async () => {
    serve({ me: meExpired, refresh: refreshInvalid });
    let finishDelete: () => void = () => undefined;
    secureStore.deleteItemAsync.mockImplementationOnce(
      (key) =>
        new Promise<void>((resolve) => {
          finishDelete = () => {
            secureStore.__entries.delete(key);
            resolve();
          };
        })
    );

    const pending = store.dispatch(validateSession());
    await waitUntil(() => secureStore.deleteItemAsync.mock.calls.length === 1);

    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    finishDelete();
    await pending;
    expect(store.getState().auth.status).toBe('signedOut');
  });

  it('keeps the user signed in if the rejected session cannot be deleted (logOut contract)', async () => {
    serve({ me: meExpired, refresh: refreshInvalid });
    secureStore.deleteItemAsync.mockRejectedValueOnce(new Error('Keystore unavailable'));

    const result = await store.dispatch(validateSession());

    expect(result.payload).toBe('logoutFailed');
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(storedSession()).toEqual(session);
  });
});

describe('validateSession — network and temporary failures keep the session', () => {
  it.each([
    ['network error', networkDown],
    ['500 "invalid token" (DummyJSON\'s answer for a malformed token)', meInvalidToken],
    ['503', () => json({ message: 'Service Unavailable' }, 503)],
    ['403', () => json({ message: 'Forbidden' }, 403)],
    ['an invalid 200 body', () => json({ unexpected: true })],
  ])('/auth/me %s → kept, no refresh attempted', async (_name, me) => {
    const requests = serve({ me });

    const result = await store.dispatch(validateSession());

    expect(result.payload).toBe('kept');
    expect(requests.map((request) => request.url)).toEqual([ME_URL]);
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(storedSession()).toEqual(session);
    expect(secureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it.each([
    ['network error', networkDown],
    ['500', () => json({ message: 'Internal Server Error' }, 500)],
    ['502', () => json({ message: 'Bad Gateway' }, 502)],
    ['an invalid 200 body', () => json({ accessToken: NEW_ACCESS })],
  ])('/auth/refresh %s → kept with the old tokens', async (_name, refresh) => {
    serve({ me: meExpired, refresh });

    const result = await store.dispatch(validateSession());

    expect(result.payload).toBe('kept');
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(storedSession()).toEqual(session);
    expect(secureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('keeps the user signed in, with the old session, when the refreshed tokens cannot be saved', async () => {
    serve({ me: meExpired, refresh: refreshOk });
    secureStore.setItemAsync.mockRejectedValueOnce(new Error('Keystore unavailable'));

    const result = await store.dispatch(validateSession());

    expect(result.payload).toBe('kept'); // not 'refreshed'
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(storedSession()).toEqual(session);
    expect(secureStore.deleteItemAsync).not.toHaveBeenCalled();
    expectNoTokensInRedux();
  });

  it('keeps the user signed in when SecureStore cannot be read for the check', async () => {
    const requests = serve({ me: meOk });
    secureStore.getItemAsync.mockRejectedValueOnce(new Error('Keystore unavailable'));

    const result = await store.dispatch(validateSession());

    expect(result.payload).toBe('kept');
    expect(requests).toEqual([]);
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
  });
});

describe('validateSession — request timeouts (shared 15 s timeout, T19)', () => {
  /** /auth/me answers 401 and /auth/refresh succeeds, except `hang`, which never answers. */
  function serveWithHang(hang: 'me' | 'refresh') {
    const urls: string[] = [];
    fetchSpy.mockImplementation((input) => {
      const request = input as Request;
      urls.push(request.url);
      if (request.url === (hang === 'me' ? ME_URL : REFRESH_URL)) {
        return new Promise<Response>((_resolve, reject) => {
          // Like React Native's fetch: an aborted request rejects with a generic AbortError.
          request.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        });
      }
      return Promise.resolve(request.url === ME_URL ? meExpired() : refreshOk());
    });
    return urls;
  }

  async function validateWithFakeTimers() {
    jest.useFakeTimers();
    try {
      const pending = store.dispatch(validateSession());
      await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
      return await pending;
    } finally {
      await jest.runOnlyPendingTimersAsync();
      jest.useRealTimers();
    }
  }

  it('keeps the session when /auth/me times out (no refresh, no logout)', async () => {
    const urls = serveWithHang('me');

    const result = await validateWithFakeTimers();

    expect(result.payload).toBe('kept');
    expect(urls).toEqual([ME_URL]);
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(storedSession()).toEqual(session);
    expect(secureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('keeps the old session when /auth/refresh times out (no logout)', async () => {
    const urls = serveWithHang('refresh');

    const result = await validateWithFakeTimers();

    expect(result.payload).toBe('kept');
    expect(urls).toEqual([ME_URL, REFRESH_URL]);
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(storedSession()).toEqual(session);
    expect(secureStore.deleteItemAsync).not.toHaveBeenCalled();
  });
});

describe('error classification', () => {
  it('treats only HTTP 401 from /auth/me as a rejected access token', () => {
    expect(isAccessTokenRejected({ status: 401, data: {} })).toBe(true);
    [403, 404, 429, 500, 503].forEach((status) => expect(isAccessTokenRejected({ status, data: {} })).toBe(false));
    expect(isAccessTokenRejected({ status: 'FETCH_ERROR', error: 'x' })).toBe(false);
    expect(isAccessTokenRejected({ status: 'TIMEOUT_ERROR', error: 'x' })).toBe(false);
    expect(isAccessTokenRejected({ status: 'PARSING_ERROR', error: 'x', originalStatus: 200, data: '' })).toBe(false);
    expect(isAccessTokenRejected(undefined)).toBe(false);
  });

  it('treats only HTTP 401/403 from /auth/refresh as a definitive rejection', () => {
    expect(isRefreshTokenRejected({ status: 401, data: {} })).toBe(true);
    expect(isRefreshTokenRejected({ status: 403, data: {} })).toBe(true);
    [400, 404, 429, 500, 502, 503].forEach((status) =>
      expect(isRefreshTokenRejected({ status, data: {} })).toBe(false)
    );
    expect(isRefreshTokenRejected({ status: 'FETCH_ERROR', error: 'x' })).toBe(false);
    expect(isRefreshTokenRejected({ status: 'TIMEOUT_ERROR', error: 'x' })).toBe(false);
    expect(isRefreshTokenRejected({ status: 'CUSTOM_ERROR', error: 'x', data: { code: 'sessionNotSaved' } })).toBe(
      false
    );
  });
});

describe('validateSession — races with logout and login', () => {
  it('discards a late /auth/me 401 after the user logged out (no refresh, nothing restored)', async () => {
    const me = held(meExpired);
    const requests = serve({ me: me.respond, refresh: refreshOk });

    const pending = store.dispatch(validateSession());
    await waitUntil(() => requests.length === 1);
    await store.dispatch(logOut());
    me.release();
    const result = await pending;

    expect(result.payload).toBe('stale');
    expect(requests.map((request) => request.url)).toEqual([ME_URL]);
    expect(store.getState().auth).toEqual({ status: 'signedOut', user: null });
    expect(storedSession()).toBeNull();
  });

  it('does not resurrect the session when a refresh succeeds after the user logged out', async () => {
    const refresh = held(refreshOk);
    const requests = serve({ me: meExpired, refresh: refresh.respond });

    const pending = store.dispatch(validateSession());
    await waitUntil(() => requests.length === 2);
    await store.dispatch(logOut());
    refresh.release();
    const result = await pending;

    expect(result.payload).toBe('stale');
    expect(storedSession()).toBeNull(); // the new tokens were NOT written
    expect(store.getState().auth).toEqual({ status: 'signedOut', user: null });
  });

  it('does not overwrite a newer login with a late refresh of the old session', async () => {
    const refresh = held(refreshOk);
    const requests = serve({ me: meExpired, refresh: refresh.respond });
    const otherUser: AuthUser = { ...user, id: 2, username: 'michaelw', firstName: 'Michael' };
    const newerSession: Session = { accessToken: 'eyJ.newer-access', refreshToken: 'eyJ.newer-refresh', user: otherUser };

    const pending = store.dispatch(validateSession());
    await waitUntil(() => requests.length === 2);
    await store.dispatch(logOut());
    secureStore.__entries.set(SESSION_STORAGE_KEY, JSON.stringify(newerSession)); // new login saved…
    store.dispatch(signedIn(otherUser)); // …and signed in
    refresh.release();
    const result = await pending;

    expect(result.payload).toBe('stale');
    expect(storedSession()).toEqual(newerSession);
    expect(store.getState().auth).toEqual({ status: 'signedIn', user: otherUser });
  });

  it('does not sign out a newer login when the old refresh token is rejected late', async () => {
    const refresh = held(refreshInvalid);
    const requests = serve({ me: meExpired, refresh: refresh.respond });
    const otherUser: AuthUser = { ...user, id: 2, username: 'michaelw', firstName: 'Michael' };
    const newerSession: Session = { accessToken: 'eyJ.newer-access', refreshToken: 'eyJ.newer-refresh', user: otherUser };

    const pending = store.dispatch(validateSession());
    await waitUntil(() => requests.length === 2);
    await store.dispatch(logOut());
    secureStore.__entries.set(SESSION_STORAGE_KEY, JSON.stringify(newerSession));
    store.dispatch(signedIn(otherUser));
    refresh.release();
    const result = await pending;

    expect(result.payload).toBe('stale');
    expect(store.getState().auth).toEqual({ status: 'signedIn', user: otherUser });
    expect(storedSession()).toEqual(newerSession);
  });
});

describe('validateSession — no unnecessary requests', () => {
  it('does nothing while signed out', async () => {
    store = setupStore({ auth: { status: 'signedOut', user: null } });
    const requests = serve({ me: meOk });

    const result = await store.dispatch(validateSession());

    expect(result.meta.requestStatus).toBe('rejected'); // skipped by its condition
    expect(requests).toEqual([]);
    expect(secureStore.getItemAsync).not.toHaveBeenCalled();
  });

  it.each(['restoring', 'restoreFailed'] as const)('does nothing while %s', async (status) => {
    store = setupStore({ auth: { status, user: null } });
    const requests = serve({ me: meOk });

    await store.dispatch(validateSession());

    expect(requests).toEqual([]);
  });

  it('makes no request when no session is stored', async () => {
    secureStore.__entries.clear();
    const requests = serve({ me: meOk });

    const result = await store.dispatch(validateSession());

    expect(result.payload).toBe('stale');
    expect(requests).toEqual([]);
  });

  it('runs a single check when started twice at once', async () => {
    const requests = serve({ me: meOk });

    const [first, second] = await Promise.all([
      store.dispatch(validateSession()),
      store.dispatch(validateSession()),
    ]);

    expect(first.payload).toBe('valid');
    expect(second.meta.requestStatus).toBe('rejected'); // skipped
    expect(requests).toHaveLength(1);
  });
});

describe('refreshSession endpoint', () => {
  it('returns only the profile and saves the tokens with the stored profile', async () => {
    serve({ refresh: refreshOk });

    const result = await store.dispatch(
      authApi.endpoints.refreshSession.initiate({ refreshToken: OLD_REFRESH, user }, { track: false })
    );

    expect(result).toEqual({ data: user });
    expect(storedSession()).toEqual({ accessToken: NEW_ACCESS, refreshToken: NEW_REFRESH, user });
  });

  it('writes nothing and fails with "sessionChanged" when the stored session is no longer the refreshed one', async () => {
    serve({ refresh: refreshOk });
    secureStore.__entries.clear();

    const result = await store.dispatch(
      authApi.endpoints.refreshSession.initiate({ refreshToken: OLD_REFRESH, user }, { track: false })
    );

    expect('error' in result && result.error).toMatchObject({ status: 'CUSTOM_ERROR', data: { code: 'sessionChanged' } });
    expect(secureStore.setItemAsync).not.toHaveBeenCalled();
  });

  it('never exposes the server body or tokens in its errors', async () => {
    serve({ refresh: () => json({ message: 'Invalid refresh token', token: OLD_REFRESH }, 403) });

    const result = await store.dispatch(
      authApi.endpoints.refreshSession.initiate({ refreshToken: OLD_REFRESH, user }, { track: false })
    );

    expect('error' in result && result.error).toEqual({
      status: 403,
      data: { message: 'Your session has expired. Please sign in again.' },
    });
    expect(JSON.stringify(result)).not.toContain(OLD_REFRESH);
  });
});

/** Polls (on real timers) until `condition` holds. */
async function waitUntil(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await flush();
  }
  expect(condition()).toBe(true);
}
