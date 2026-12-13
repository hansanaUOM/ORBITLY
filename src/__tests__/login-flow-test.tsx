import { fireEvent, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedOut } from '@/features/auth/auth-slice';
import { baseApi } from '@/services/api/base-api';
import { store } from '@/store';
import { resetSecureStoreMock, type SecureStoreMock } from '@/test-utils/secure-store-mock';

// End-to-end through the real routes, root layout, Provider, auth guard, login API and session
// storage (only the network and the native SecureStore are stubbed).
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
const secureStore = SecureStore as unknown as SecureStoreMock;

const loginResponse = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  gender: 'female',
  image: 'https://dummyjson.com/icon/emilys/128',
  accessToken: 'eyJhbGciOi.access-token-payload.sig',
  refreshToken: 'eyJhbGciOi.refresh-token-payload.sig',
};

let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  resetSecureStoreMock(secureStore);
  fetchSpy = jest.spyOn(globalThis, 'fetch');
});

afterEach(() => {
  store.dispatch(signedOut());
  store.dispatch(baseApi.util.resetApiState());
  // renderRouter switches Jest to fake timers, so a real-timer tick would never fire here; pending
  // fake timers (e.g. RTK's requestAnimationFrame batch notification) are simply discarded.
  jest.clearAllTimers();
  fetchSpy.mockRestore();
});

async function signInWith(username: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('Username'), username);
  await fireEvent.changeText(screen.getByLabelText('Password'), password);
  await fireEvent.press(screen.getByRole('button', { name: 'Sign in' }));
}

describe('sign-in flow', () => {
  it('signs in with the demo account and opens the Home tabs (no credentials in the URL)', async () => {
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify(loginResponse), { status: 200, headers: { 'Content-Type': 'application/json' } })
    );
    await renderRouter('./src/app');
    expect(screen).toHavePathname('/login');

    await signInWith('emilys', 'emilyspass');

    await waitFor(() => expect(screen).toHavePathname('/'));
    expect(screen.getByRole('button', { name: /Home/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Favourites/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Profile/ })).toBeOnTheScreen();
    expect(screen).toHaveSearchParams({});
    expect(store.getState().auth.user?.username).toBe('emilys');
    expect(secureStore.__entries.size).toBe(1);
  });

  it('stays on Login with a friendly error after wrong credentials', async () => {
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify({ message: 'Invalid credentials' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    await renderRouter('./src/app');

    await signInWith('emilys', 'wrong-password');

    expect(await screen.findByText('Incorrect username or password.')).toBeOnTheScreen();
    expect(screen).toHavePathname('/login');
    expect(store.getState().auth.status).toBe('signedOut');
    await waitFor(() => expect(screen.getByLabelText('Password')).toHaveDisplayValue(''));
  });
});
