import { fireEvent, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { renderRouter, screen, testRouter } from 'expo-router/testing-library';

import { signedOut } from '@/features/auth/auth-slice';
import { baseApi } from '@/services/api/base-api';
import { store } from '@/store';
import { resetSecureStoreMock, type SecureStoreMock } from '@/test-utils/secure-store-mock';

// End-to-end through the real routes (Login → Register → Login), the real registerUser mutation and
// the real store; only the network and the native SecureStore are stubbed.
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
const secureStore = SecureStore as unknown as SecureStoreMock;

const PASSWORD = 'analytical1';
const form = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  username: 'ada.lovelace',
  email: 'ada@example.com',
};
// DummyJSON /users/add echoes the submitted data, including the password.
const registerResponse = { id: 209, ...form, password: PASSWORD, image: '', gender: '' };

let fetchSpy: jest.SpiedFunction<typeof fetch>;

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

const respondWith = (body: unknown, status: number) =>
  fetchSpy.mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
  );

/** Returns the renderRouter result, which has the typed navigation-state helpers. */
async function openRegisterAndSubmit() {
  const router = await renderRouter('./src/app');
  await fireEvent.press(screen.getByRole('button', { name: 'Create an account' }));
  expect(screen).toHavePathname('/register');

  await fireEvent.changeText(screen.getByLabelText('First name'), form.firstName);
  await fireEvent.changeText(screen.getByLabelText('Last name'), form.lastName);
  await fireEvent.changeText(screen.getByLabelText('Username'), ` ${form.username} `);
  await fireEvent.changeText(screen.getByLabelText('Email'), form.email);
  await fireEvent.changeText(screen.getByLabelText('Password'), PASSWORD);
  await fireEvent.changeText(screen.getByLabelText('Confirm password'), PASSWORD);
  await fireEvent.press(screen.getByRole('button', { name: 'Create account' }));
  return router;
}

describe('registration flow (simulated DummyJSON registration, D5)', () => {
  it('returns to Login with the username pre-filled and an informational notice', async () => {
    respondWith(registerResponse, 201);

    const router = await openRegisterAndSubmit();

    await waitFor(() => expect(screen).toHavePathname('/login'));
    // Only the username and the notice flag travel in the URL — never the passwords.
    expect(screen).toHaveSearchParams({ notice: 'registered', username: form.username });
    // The whole navigation state (every route's params, all stacks) contains no password.
    const navigationState = JSON.stringify(router.getRouterState());
    expect(navigationState).toContain(form.username);
    expect(navigationState).not.toContain(PASSWORD);
    expect(router.getPathnameWithParams()).not.toContain(PASSWORD);

    const notice = screen.getByTestId('registration-notice');
    expect(notice).toHaveTextContent(/Registration request sent/);
    expect(notice).toHaveTextContent(/only simulates registration/);
    expect(notice).toHaveTextContent(/ada\.lovelace/);
    expect(screen.queryByRole('alert')).toBeNull(); // informational, not an error
    expect(screen.getByLabelText('Username')).toHaveDisplayValue(form.username);
    expect(screen.getByLabelText('Password')).toHaveDisplayValue('');

    // Back on the original Login screen, not a second copy pushed on top of Register.
    expect(testRouter.canGoBack()).toBe(false);
  });

  it('does not sign in, save a session or keep the echoed password anywhere', async () => {
    respondWith(registerResponse, 201);

    await openRegisterAndSubmit();
    await waitFor(() => expect(screen).toHavePathname('/login'));

    expect(store.getState().auth).toEqual({ status: 'signedOut', user: null });
    expect(secureStore.setItemAsync).not.toHaveBeenCalled();
    expect(JSON.stringify(store.getState())).not.toContain(PASSWORD);
    const request = fetchSpy.mock.calls[0][0] as Request;
    expect(request.url).toBe('https://dummyjson.com/users/add');
    expect(await request.json()).toEqual({ ...form, password: PASSWORD });
  });

  it('stays on Register with a friendly error when the API fails', async () => {
    respondWith({ message: 'Service unavailable', password: PASSWORD }, 503);

    await openRegisterAndSubmit();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Registration is unavailable right now. Please try again later.',
      { exact: false }
    );
    expect(screen).toHavePathname('/register');
    await waitFor(() => expect(screen.getByLabelText('Password')).toHaveDisplayValue(''));
    expect(screen.getByLabelText('Confirm password')).toHaveDisplayValue('');
    expect(screen.getByLabelText('Username')).toHaveDisplayValue(` ${form.username} `);
    expect(store.getState().auth.status).toBe('signedOut');
  });

  it('does not show an old notice after leaving Login again without registering', async () => {
    respondWith(registerResponse, 201);
    await openRegisterAndSubmit();
    await waitFor(() => expect(screen).toHavePathname('/login'));
    expect(screen.getByTestId('registration-notice')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Create an account' }));
    expect(screen).toHavePathname('/register');
    await fireEvent.press(screen.getByRole('button', { name: 'Back to sign in' }));

    expect(screen).toHavePathname('/login');
    expect(screen).toHaveSearchParams({});
    expect(screen.queryByTestId('registration-notice')).toBeNull();
  });

  it('ignores invalid notice params from a deep link', async () => {
    await renderRouter('./src/app', { initialUrl: '/login?notice=hacked&username=ada.lovelace' });
    expect(screen.queryByTestId('registration-notice')).toBeNull();
    expect(screen.getByLabelText('Username')).toHaveDisplayValue('');
  });
});
