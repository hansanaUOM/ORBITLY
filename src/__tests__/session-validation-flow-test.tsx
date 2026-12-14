import { fireEvent, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedOut } from '@/features/auth/auth-slice';
import { restoreSession } from '@/features/auth/session-restore';
import { SESSION_STORAGE_KEY } from '@/features/auth/session-storage';
import type { AuthUser, Session } from '@/features/auth/types';
import { baseApi } from '@/services/api/base-api';
import { isApodListUrl, isNewsListUrl } from '@/test-utils/home-fetch';
import { store } from '@/store';
import { resetSecureStoreMock, type SecureStoreMock } from '@/test-utils/secure-store-mock';

// T17 through the real root layout: restore (offline) → background online check → refresh or
// logout. Only native SecureStore and the network are stubbed.
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
const secureStore = SecureStore as unknown as SecureStoreMock;

const ME_URL = 'https://dummyjson.com/auth/me';
const REFRESH_URL = 'https://dummyjson.com/auth/refresh';
const LOGIN_URL = 'https://dummyjson.com/auth/login';

const OLD_ACCESS = 'eyJhbGciOi.old-access-token.sig';
const OLD_REFRESH = 'eyJhbGciOi.old-refresh-token.sig';
const NEW_ACCESS = 'eyJhbGciOi.new-access-token.sig';
const NEW_REFRESH = 'eyJhbGciOi.new-refresh-token.sig';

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

let fetchSpy: jest.SpiedFunction<typeof fetch>;

/**
 * Answers by URL; returns the list of requested auth URLs (in order). Since T24/T25 the Home tab also
 * loads the news feed and the APOD highlight: those requests are answered (offline) but not
 * recorded, because these tests are about the session check's DummyJSON requests. Any other
 * unexpected request still fails the test.
 */
function serve(routes: Record<string, () => Response | Promise<Response>>) {
  const urls: string[] = [];
  fetchSpy.mockImplementation(async (input) => {
    const { url } = input as Request;
    if (isNewsListUrl(url) || isApodListUrl(url)) {
      throw new TypeError('Network request failed');
    }
    urls.push(url);
    const respond = routes[url];
    if (!respond) {
      throw new Error(`Unexpected request to ${url}`);
    }
    return respond();
  });
  return urls;
}

const storedSession = (): Session | null => {
  const raw = secureStore.__entries.get(SESSION_STORAGE_KEY);
  return raw ? (JSON.parse(raw) as Session) : null;
};

async function launch() {
  store.dispatch(restoreSession.pending('test-launch', undefined));
  await renderRouter('./src/app');
}

beforeEach(() => {
  resetSecureStoreMock(secureStore);
  fetchSpy = jest.spyOn(globalThis, 'fetch');
});

afterEach(() => {
  store.dispatch(signedOut());
  store.dispatch(baseApi.util.resetApiState());
  jest.clearAllTimers(); // renderRouter uses fake timers
  fetchSpy.mockRestore();
});

describe('online session check after launch', () => {
  it('refreshes an expired access token in the background and stays on Home', async () => {
    secureStore.__entries.set(SESSION_STORAGE_KEY, JSON.stringify(session));
    const urls = serve({
      [ME_URL]: () => json({ message: 'Token Expired!' }, 401),
      [REFRESH_URL]: () => json({ accessToken: NEW_ACCESS, refreshToken: NEW_REFRESH }),
    });

    await launch();

    await waitFor(() => expect(storedSession()?.accessToken).toBe(NEW_ACCESS));
    expect(urls).toEqual([ME_URL, REFRESH_URL]);
    expect(storedSession()).toEqual({ accessToken: NEW_ACCESS, refreshToken: NEW_REFRESH, user });
    expect(screen).toHavePathname('/');
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(JSON.stringify(store.getState())).not.toMatch(/old-access|old-refresh|new-access|new-refresh/);
  });

  it('returns to Login when the refresh token is rejected, after deleting the saved session', async () => {
    secureStore.__entries.set(SESSION_STORAGE_KEY, JSON.stringify(session));
    serve({
      [ME_URL]: () => json({ message: 'Token Expired!' }, 401),
      [REFRESH_URL]: () => json({ message: 'Invalid refresh token' }, 403),
    });

    await launch();

    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(secureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_STORAGE_KEY);
    expect(storedSession()).toBeNull();
    expect(store.getState().auth).toEqual({ status: 'signedOut', user: null });
  });

  it.each([
    ['DummyJSON is unreachable', () => Promise.reject(new TypeError('Network request failed'))],
    ['DummyJSON answers 503', () => json({ message: 'Service Unavailable' }, 503)],
  ])('keeps the user on Home when %s', async (_name, me) => {
    secureStore.__entries.set(SESSION_STORAGE_KEY, JSON.stringify(session));
    const urls = serve({ [ME_URL]: me });

    await launch();

    await waitFor(() => expect(urls).toEqual([ME_URL]));
    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(storedSession()).toEqual(session);
  });

  it('makes no request when no session is saved', async () => {
    const urls = serve({});

    await launch();

    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(urls).toEqual([]);
  });

  it('makes no request when secure storage cannot be read at launch', async () => {
    secureStore.__entries.set(SESSION_STORAGE_KEY, JSON.stringify(session));
    secureStore.getItemAsync.mockRejectedValueOnce(new Error('Keystore unavailable'));
    const urls = serve({});

    await launch();

    expect(await screen.findByTestId('session-restore-error')).toBeOnTheScreen();
    expect(urls).toEqual([]);
  });

  it('does not check again after a normal sign-in (only the login request is made)', async () => {
    const urls = serve({
      [LOGIN_URL]: () => json({ ...user, gender: 'female', accessToken: NEW_ACCESS, refreshToken: NEW_REFRESH }),
    });
    await launch();
    await waitFor(() => expect(screen).toHavePathname('/login'));

    await fireEvent.changeText(screen.getByLabelText('Username'), 'emilys');
    await fireEvent.changeText(screen.getByLabelText('Password'), 'emilyspass');
    await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(urls).toEqual([LOGIN_URL]);
  });
});
