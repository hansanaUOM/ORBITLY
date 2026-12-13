import { act, fireEvent, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedOut } from '@/features/auth/auth-slice';
import { restoreSession } from '@/features/auth/session-restore';
import { SESSION_STORAGE_KEY } from '@/features/auth/session-storage';
import type { AuthUser, Session } from '@/features/auth/types';
import { LOGOUT_ERROR_MESSAGE } from '@/features/auth/use-logout';
import { baseApi } from '@/services/api/base-api';
import { store } from '@/store';
import { resetSecureStoreMock, type SecureStoreMock } from '@/test-utils/secure-store-mock';

// Profile + logout through the real routes, root layout (session restore + guards) and store.
// Only native SecureStore and the network are stubbed.
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
const secureStore = SecureStore as unknown as SecureStoreMock;

const ACCESS_TOKEN = 'eyJhbGciOi.access-token-payload.sig';
const user: AuthUser = {
  id: 42,
  username: 'testpilot',
  firstName: 'Valentina',
  lastName: 'Tereshkova',
  email: 'valentina@example.com',
  image: 'https://dummyjson.com/icon/testpilot/128',
};
const session: Session = { accessToken: ACCESS_TOKEN, refreshToken: 'eyJhbGciOi.refresh.sig', user };

/** Fresh launch with `user`'s session saved: the root layout restores it from SecureStore. */
async function launchSignedInAtProfile() {
  secureStore.__entries.set(SESSION_STORAGE_KEY, JSON.stringify(session));
  store.dispatch(restoreSession.pending('test-launch', undefined));
  await renderRouter('./src/app', { initialUrl: '/profile' });
  await waitFor(() => expect(screen).toHavePathname('/profile'));
}

const logoutButton = () => screen.getByRole('button', { name: 'Log out' });

let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  resetSecureStoreMock(secureStore);
  // The background session check after the launch restore (T17) sees a valid token.
  fetchSpy = jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(
      async () => new Response(JSON.stringify(user), { status: 200, headers: { 'Content-Type': 'application/json' } })
    );
});

afterEach(() => {
  store.dispatch(signedOut());
  store.dispatch(baseApi.util.resetApiState());
  jest.clearAllTimers(); // renderRouter uses fake timers
  fetchSpy.mockRestore();
});

describe('Profile tab', () => {
  it("shows the signed-in user's name, username, email and avatar from Redux", async () => {
    await launchSignedInAtProfile();

    expect(screen.getByRole('header', { name: 'Valentina Tereshkova' })).toBeOnTheScreen();
    expect(screen.getByText('@testpilot')).toBeOnTheScreen();
    expect(screen.getByLabelText('Email, valentina@example.com')).toBeOnTheScreen();
    expect(screen.getByTestId('profile-avatar-image')).toBeOnTheScreen();
    expect(screen.queryByText(/Emily/)).toBeNull(); // nothing hard-coded
  });
});

describe('logout', () => {
  it('deletes the saved session, clears auth state and the API cache, and returns to Login', async () => {
    await launchSignedInAtProfile();
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1)); // launch-time /auth/me check
    fetchSpy.mockClear();

    await fireEvent.press(logoutButton());

    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(secureStore.deleteItemAsync).toHaveBeenCalledWith(SESSION_STORAGE_KEY);
    expect(secureStore.__entries.has(SESSION_STORAGE_KEY)).toBe(false);
    expect(store.getState().auth).toEqual({ status: 'signedOut', user: null });
    expect(store.getState().api.mutations).toEqual({});
    expect(store.getState().api.queries).toEqual({});
    expect(screen.getByRole('header', { name: 'Sign in' })).toBeOnTheScreen();
    expect(JSON.stringify(store.getState())).not.toContain(ACCESS_TOKEN);
    expect(fetchSpy).not.toHaveBeenCalled(); // logout is local only
  });

  it('shows Login on the next launch after logging out', async () => {
    await launchSignedInAtProfile();
    await fireEvent.press(logoutButton());
    await waitFor(() => expect(screen).toHavePathname('/login'));

    // Relaunch: back to the launch state; the root layout restores from (now empty) SecureStore.
    store.dispatch(restoreSession.pending('test-relaunch', undefined));
    await renderRouter('./src/app');

    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(store.getState().auth).toEqual({ status: 'signedOut', user: null });
    expect(secureStore.__entries.size).toBe(0);
  });

  it('stays signed in on Profile with a friendly error when SecureStore cannot delete the session, and can retry', async () => {
    await launchSignedInAtProfile();
    secureStore.deleteItemAsync.mockRejectedValueOnce(new Error('Keystore unavailable'));

    await fireEvent.press(logoutButton());

    expect(await screen.findByText(LOGOUT_ERROR_MESSAGE)).toBeOnTheScreen();
    expect(screen.getByRole('alert')).toBeOnTheScreen();
    expect(screen.queryByText(/Keystore|orbitly\.session/)).toBeNull(); // no technical details
    expect(screen).toHavePathname('/profile');
    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(secureStore.__entries.has(SESSION_STORAGE_KEY)).toBe(true);
    expect(logoutButton()).toBeEnabled();

    await fireEvent.press(logoutButton());

    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(store.getState().auth.status).toBe('signedOut');
    expect(secureStore.__entries.has(SESSION_STORAGE_KEY)).toBe(false);
  });

  it('shows a loading state and ignores repeated presses while logging out', async () => {
    await launchSignedInAtProfile();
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

    await fireEvent.press(logoutButton());

    expect(logoutButton()).toBeDisabled();
    expect(logoutButton()).toBeBusy();
    await fireEvent.press(logoutButton());
    await fireEvent.press(logoutButton());
    expect(store.getState().auth.status).toBe('signedIn'); // not signed out before deletion finishes

    await act(async () => release());

    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(secureStore.deleteItemAsync).toHaveBeenCalledTimes(1);
  });
});
