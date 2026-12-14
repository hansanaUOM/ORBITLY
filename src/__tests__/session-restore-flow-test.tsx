import { act, fireEvent, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import * as SplashScreen from 'expo-splash-screen';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedOut } from '@/features/auth/auth-slice';
import { restoreSession } from '@/features/auth/session-restore';
import { SESSION_STORAGE_KEY } from '@/features/auth/session-storage';
import type { AuthUser, Session } from '@/features/auth/types';
import { baseApi } from '@/services/api/base-api';
import { DUMMYJSON_BASE_URL } from '@/services/config';
import { store } from '@/store';
import { resetSecureStoreMock, type SecureStoreMock } from '@/test-utils/secure-store-mock';

// Launch behaviour of the real root layout + routes (T15). Only native modules (SecureStore, splash
// screen) and the network are stubbed.
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve(true)),
  hide: jest.fn(),
  hideAsync: jest.fn(() => Promise.resolve()),
}));
const secureStore = SecureStore as unknown as SecureStoreMock;
const splash = jest.mocked(SplashScreen);

const ACCESS_TOKEN = 'eyJhbGciOi.access-token-payload.sig';
const user: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: 'https://dummyjson.com/icon/emilys/128',
};
const session: Session = { accessToken: ACCESS_TOKEN, refreshToken: 'refresh-token', user };
const saveStoredSession = () => secureStore.__entries.set(SESSION_STORAGE_KEY, JSON.stringify(session));

/** Puts the shared app store back into its launch state (as on a fresh app start). */
const resetToLaunchState = () => store.dispatch(restoreSession.pending('test-launch', undefined));

/** Holds SecureStore's next read until `release()` is called. */
function holdNextRead() {
  let release: () => void = () => undefined;
  const original = secureStore.getItemAsync.getMockImplementation();
  secureStore.getItemAsync.mockImplementationOnce(
    (key) =>
      new Promise((resolve) => {
        release = () => resolve(original ? original(key) : null);
      })
  );
  return () => release();
}

let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  resetSecureStoreMock(secureStore);
  splash.hide.mockClear();
  resetToLaunchState();
  // Offline by default: the background session check (T17) that follows a restore fails to connect.
  fetchSpy = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));
});

afterEach(() => {
  store.dispatch(signedOut());
  store.dispatch(baseApi.util.resetApiState());
  jest.clearAllTimers(); // renderRouter uses fake timers
  fetchSpy.mockRestore();
});

describe('session restoration on launch', () => {
  it('keeps the splash screen up from module load (preventAutoHideAsync at root-layout scope)', async () => {
    await renderRouter('./src/app');
    expect(splash.preventAutoHideAsync).toHaveBeenCalled();
  });

  it('renders neither Login nor the app tabs while restoring, then opens the tabs for a saved session', async () => {
    saveStoredSession();
    const release = holdNextRead();

    await renderRouter('./src/app');

    // Still restoring: nothing from either route group, and the splash stays up.
    expect(store.getState().auth.status).toBe('restoring');
    expect(screen.queryByText('Sign in')).toBeNull();
    expect(screen.queryByLabelText('Username')).toBeNull();
    expect(screen.queryByRole('button', { name: /Home/ })).toBeNull();
    expect(splash.hide).not.toHaveBeenCalled();

    await act(async () => release());

    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(screen.getByRole('button', { name: /Favourites/ })).toBeOnTheScreen();
    expect(screen.queryByText('Sign in')).toBeNull(); // Login was never shown
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(splash.hide).toHaveBeenCalledTimes(1);
  });

  it('restores a saved session without waiting for the network, and without tokens in Redux', async () => {
    saveStoredSession();
    // The network never answers: restoration must not depend on it.
    let failRequest: () => void = () => undefined;
    const statusAtRequest: string[] = [];
    fetchSpy.mockImplementation((input) => {
      // Since T24 Home also loads the news feed; it fails offline and isn't part of this check.
      if (!(input as Request).url.startsWith(DUMMYJSON_BASE_URL)) {
        return Promise.reject(new TypeError('Network request failed'));
      }
      return new Promise((_resolve, reject) => {
        statusAtRequest.push(store.getState().auth.status);
        failRequest = () => reject(new TypeError('Network request failed'));
      });
    });

    await renderRouter('./src/app');

    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(splash.hide).toHaveBeenCalledTimes(1);
    // The restore itself made no request; the only one is T17's background /auth/me check, which
    // starts after the user is already signed in.
    const authUrls = fetchSpy.mock.calls
      .map(([input]) => (input as Request).url)
      .filter((url) => url.startsWith(DUMMYJSON_BASE_URL));
    expect(authUrls).toEqual(['https://dummyjson.com/auth/me']);
    expect(statusAtRequest).toEqual(['signedIn']);
    expect(JSON.stringify(store.getState())).not.toContain(ACCESS_TOKEN);

    await act(async () => failRequest()); // offline: the session is kept
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(screen).toHavePathname('/');
  });

  it('opens Login when no session is saved, and hides the splash', async () => {
    await renderRouter('./src/app');

    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(screen.getByRole('header', { name: 'Sign in' })).toBeOnTheScreen();
    expect(store.getState().auth.status).toBe('signedOut');
    expect(splash.hide).toHaveBeenCalledTimes(1);
  });

  it('protected deep links still go to Login when no session is saved', async () => {
    await renderRouter('./src/app', { initialUrl: '/discovery/news-1' });

    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(screen.queryByText('Item ID: news-1')).toBeNull();
  });

  it('shows a retry screen (not Login) when SecureStore fails, hides the splash, and retries successfully', async () => {
    saveStoredSession();
    secureStore.getItemAsync.mockRejectedValueOnce(new Error('Keystore unavailable'));

    await renderRouter('./src/app');

    expect(await screen.findByTestId('session-restore-error')).toBeOnTheScreen();
    expect(screen.getByText("Couldn't open your session")).toBeOnTheScreen();
    expect(screen.queryByText(/Keystore/)).toBeNull(); // no internal details
    expect(screen.queryByText('Sign in')).toBeNull(); // not treated as signed out
    expect(store.getState().auth.status).toBe('restoreFailed');
    expect(secureStore.__entries.has(SESSION_STORAGE_KEY)).toBe(true); // nothing deleted
    expect(splash.hide).toHaveBeenCalledTimes(1); // the splash is not left up

    const release = holdNextRead();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    // Retrying after the splash is gone shows a loading indicator, not a blank screen.
    expect(screen.getByTestId('session-restoring')).toBeOnTheScreen();
    expect(screen.queryByTestId('session-restore-error')).toBeNull();

    await act(async () => release());
    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(splash.hide).toHaveBeenCalledTimes(1); // never hidden twice
  });
});
