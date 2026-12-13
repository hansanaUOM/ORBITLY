import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { Provider } from 'react-redux';

import { AuthErrorMessages } from '@/features/auth/api/auth-api';
import { signedIn } from '@/features/auth/auth-slice';
import { DEMO_PASSWORD, DEMO_USERNAME, LoginForm } from '@/features/auth/components/login-form';
import { SESSION_STORAGE_KEY } from '@/features/auth/session-storage';
import type { AuthUser } from '@/features/auth/types';
import { ValidationMessages } from '@/features/auth/validation';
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
const REFRESH_TOKEN = 'eyJhbGciOi.refresh-token-payload.sig';
const user: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: 'https://dummyjson.com/icon/emilys/128',
};
const loginResponse = { ...user, gender: 'female', accessToken: ACCESS_TOKEN, refreshToken: REFRESH_TOKEN };

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

let store: AppStore;
let dispatchSpy: jest.SpyInstance;
let fetchSpy: jest.SpiedFunction<typeof fetch>;
let consoleSpies: jest.SpyInstance[];

beforeEach(() => {
  resetSecureStoreMock(secureStore);
  // These forms are only reachable once session restoration has finished as signed out (T15).
  store = setupStore({ auth: { status: 'signedOut', user: null } });
  dispatchSpy = jest.spyOn(store, 'dispatch');
  fetchSpy = jest.spyOn(globalThis, 'fetch');
  consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
    jest.spyOn(console, method).mockImplementation(() => undefined)
  );
});

afterEach(async () => {
  store.dispatch(baseApi.util.resetApiState());
  await new Promise((resolve) => setTimeout(resolve, 0));
  fetchSpy.mockRestore();
  consoleSpies.forEach((spy) => {
    expect(spy).not.toHaveBeenCalled(); // no credentials/tokens/responses logged, no act() warnings
    spy.mockRestore();
  });
});

const renderForm = () =>
  render(
    <Provider store={store}>
      <LoginForm />
    </Provider>
  );
const usernameInput = () => screen.getByLabelText('Username');
const passwordInput = () => screen.getByLabelText('Password');
const submitButton = () => screen.getByRole('button', { name: 'Sign in' });
const submit = () => fireEvent.press(submitButton());
const signedInDispatched = () =>
  dispatchSpy.mock.calls.some(([action]) => signedIn.match(action as Parameters<typeof signedIn.match>[0]));

/** The press starts the (asynchronous) sign-in; tests then wait for its visible outcome. */
async function fillAndSubmit(username: string, password: string) {
  await fireEvent.changeText(usernameInput(), username);
  await fireEvent.changeText(passwordInput(), password);
  await submit();
}

/** Waits until the attempt has settled (request made, button no longer busy). */
const waitForAttemptToSettle = () =>
  waitFor(() => {
    expect(fetchSpy).toHaveBeenCalled();
    expect(submitButton()).not.toBeBusy();
    expect(passwordInput()).toHaveDisplayValue('');
  });

describe('LoginForm validation', () => {
  it('shows username and password errors on an empty submit and does not call the API', async () => {
    await renderForm();

    await submit();

    expect(screen.getByText(ValidationMessages.usernameRequired)).toBeOnTheScreen();
    expect(screen.getByText(ValidationMessages.passwordRequired)).toBeOnTheScreen();
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(screen.queryByTestId('login-error')).toBeNull(); // no API banner for field errors
  });

  it('shows the username length error for an invalid username', async () => {
    await renderForm();

    await fillAndSubmit('ab', 'anything');

    expect(screen.getByText(ValidationMessages.usernameLength)).toBeOnTheScreen();
    expect(screen.queryByText(ValidationMessages.passwordRequired)).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('clears a field error when that field is edited', async () => {
    await renderForm();
    await submit();

    await fireEvent.changeText(usernameInput(), 'emilys');

    expect(screen.queryByText(ValidationMessages.usernameRequired)).toBeNull();
    expect(screen.getByText(ValidationMessages.passwordRequired)).toBeOnTheScreen();
  });

  it('shows the demo credentials as a hint without pre-filling the fields', async () => {
    await renderForm();

    expect(screen.getByText('Demo account')).toBeOnTheScreen();
    expect(screen.getByTestId('demo-credentials')).toHaveTextContent(
      new RegExp(`${DEMO_USERNAME}.*${DEMO_PASSWORD}`)
    );
    expect(usernameInput()).toHaveDisplayValue('');
    expect(passwordInput()).toHaveDisplayValue('');
    expect(passwordInput()).toHaveProp('secureTextEntry', true);
  });
});

describe('LoginForm successful sign-in', () => {
  it('sends the exact password, saves the session first, then dispatches signedIn with the user', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(loginResponse));
    await renderForm();

    await fillAndSubmit('  emilys ', ' emilyspass ');
    await waitFor(() => expect(store.getState().auth.status).toBe('signedIn'));

    const request = fetchSpy.mock.calls[0][0] as Request;
    expect(await request.json()).toEqual({ username: 'emilys', password: ' emilyspass ', expiresInMins: 60 });

    // Session saved to SecureStore before the user is signed in.
    expect(secureStore.setItemAsync).toHaveBeenCalledTimes(1);
    const signedInCall = dispatchSpy.mock.calls.findIndex(([action]) =>
      signedIn.match(action as Parameters<typeof signedIn.match>[0])
    );
    expect(signedInCall).toBeGreaterThanOrEqual(0);
    expect(secureStore.setItemAsync.mock.invocationCallOrder[0]).toBeLessThan(
      dispatchSpy.mock.invocationCallOrder[signedInCall]
    );
    expect(dispatchSpy.mock.calls[signedInCall][0]).toEqual(signedIn(user));

    expect(store.getState().auth).toEqual({ status: 'signedIn', user });
    expect(JSON.parse(secureStore.__entries.get(SESSION_STORAGE_KEY) ?? 'null')).toEqual({
      accessToken: ACCESS_TOKEN,
      refreshToken: REFRESH_TOKEN,
      user,
    });
  });

  it('keeps tokens and the password out of Redux and clears the password field afterwards', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(loginResponse));
    await renderForm();

    await fillAndSubmit('emilys', 'emilyspass');
    await waitForAttemptToSettle();

    const state = JSON.stringify(store.getState());
    expect(state).not.toContain(ACCESS_TOKEN);
    expect(state).not.toContain(REFRESH_TOKEN);
    expect(state).not.toContain('emilyspass');
    expect(secureStore.setItemAsync.mock.calls[0][1]).not.toContain('emilyspass');
    expect(passwordInput()).toHaveDisplayValue('');
  });

  it('shows a busy, disabled button (no duplicate submits) and read-only fields while signing in', async () => {
    let respond: (response: Response) => void = () => undefined;
    fetchSpy.mockImplementation(() => new Promise<Response>((resolve) => (respond = resolve)));
    await renderForm();

    await fillAndSubmit('emilys', 'emilyspass');
    await waitFor(() => expect(submitButton()).toBeBusy());
    expect(submitButton()).toBeDisabled();
    expect(usernameInput()).toHaveProp('editable', false);
    expect(passwordInput()).toHaveProp('editable', false);

    await submit(); // ignored while loading
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    respond(jsonResponse(loginResponse));
    await waitFor(() => expect(store.getState().auth.status).toBe('signedIn'));
    await waitForAttemptToSettle();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });
});

describe('LoginForm failed sign-in', () => {
  it('shows a friendly error for wrong credentials, stays signed out and clears the password', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ message: 'Invalid credentials' }, 400));
    await renderForm();

    await fillAndSubmit('emilys', 'wrong-password');

    expect(await screen.findByRole('alert')).toHaveTextContent(AuthErrorMessages.invalidCredentials, {
      exact: false,
    });
    await waitForAttemptToSettle();
    expect(store.getState().auth).toEqual({ status: 'signedOut', user: null });
    expect(signedInDispatched()).toBe(false);
    expect(usernameInput()).toHaveDisplayValue('emilys');
    expect(secureStore.setItemAsync).not.toHaveBeenCalled();
  });

  it('shows a friendly network error message', async () => {
    fetchSpy.mockRejectedValue(new TypeError('Network request failed'));
    await renderForm();

    await fillAndSubmit('emilys', 'emilyspass');

    expect(await screen.findByRole('alert')).toHaveTextContent(AuthErrorMessages.network, { exact: false });
    await waitForAttemptToSettle();
    expect(store.getState().auth.status).toBe('signedOut');
  });

  it('does not sign in when the session cannot be saved to SecureStore', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(loginResponse));
    secureStore.setItemAsync.mockRejectedValueOnce(new Error('Keychain unavailable'));
    await renderForm();

    await fillAndSubmit('emilys', 'emilyspass');

    expect(await screen.findByRole('alert')).toHaveTextContent(AuthErrorMessages.sessionNotSaved, {
      exact: false,
    });
    await waitForAttemptToSettle();
    expect(screen.queryByText(/Keychain/)).toBeNull();
    expect(signedInDispatched()).toBe(false);
    expect(store.getState().auth).toEqual({ status: 'signedOut', user: null });
    expect(JSON.stringify(store.getState())).not.toContain(ACCESS_TOKEN);
  });

  it('clears the previous error when the user edits a field', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ message: 'Invalid credentials' }, 400));
    await renderForm();
    await fillAndSubmit('emilys', 'wrong-password');
    expect(await screen.findByTestId('login-error')).toBeOnTheScreen();
    await waitForAttemptToSettle();

    await fireEvent.changeText(passwordInput(), 'e');

    expect(screen.queryByTestId('login-error')).toBeNull();
  });
});
