import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { Provider } from 'react-redux';

import { AuthErrorMessages } from '@/features/auth/api/auth-api';
import { signedIn } from '@/features/auth/auth-slice';
import { RegisterForm } from '@/features/auth/components/register-form';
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

const PASSWORD = ' analytical1 ';
const valid = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  username: 'ada.lovelace',
  email: 'ada@example.com',
};
const registerResponse = { id: 209, ...valid, password: PASSWORD, image: '', gender: '', age: null };

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

let store: AppStore;
let dispatchSpy: jest.SpyInstance;
let fetchSpy: jest.SpiedFunction<typeof fetch>;
let consoleSpies: jest.SpyInstance[];
let onRegistered: jest.Mock;

beforeEach(() => {
  resetSecureStoreMock(secureStore);
  // These forms are only reachable once session restoration has finished as signed out (T15).
  store = setupStore({ auth: { status: 'signedOut', user: null } });
  dispatchSpy = jest.spyOn(store, 'dispatch');
  fetchSpy = jest.spyOn(globalThis, 'fetch');
  onRegistered = jest.fn();
  consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
    jest.spyOn(console, method).mockImplementation(() => undefined)
  );
});

afterEach(async () => {
  store.dispatch(baseApi.util.resetApiState());
  await new Promise((resolve) => setTimeout(resolve, 0));
  fetchSpy.mockRestore();
  consoleSpies.forEach((spy) => {
    expect(spy).not.toHaveBeenCalled(); // nothing logged (no passwords, responses or act warnings)
    spy.mockRestore();
  });
});

const renderForm = () =>
  render(
    <Provider store={store}>
      <RegisterForm onRegistered={onRegistered} />
    </Provider>
  );
const field = (label: string) => screen.getByLabelText(label);
const submit = () => fireEvent.press(screen.getByRole('button', { name: 'Create account' }));

async function fill(values: Partial<Record<string, string>>) {
  for (const [label, value] of Object.entries(values)) {
    await fireEvent.changeText(field(label), value ?? '');
  }
}

const fillValid = () =>
  fill({
    'First name': valid.firstName,
    'Last name': valid.lastName,
    Username: valid.username,
    Email: valid.email,
    Password: PASSWORD,
    'Confirm password': PASSWORD,
  });

/** Waits until a submission attempt has settled (request made, button idle, passwords cleared). */
const waitForAttemptToSettle = () =>
  waitFor(() => {
    expect(fetchSpy).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Create account' })).not.toBeBusy();
    expect(field('Password')).toHaveDisplayValue('');
  });

describe('RegisterForm', () => {
  it('renders all six fields with hidden password inputs', async () => {
    await renderForm();

    ['First name', 'Last name', 'Username', 'Email', 'Password', 'Confirm password'].forEach((label) => {
      expect(field(label)).toBeOnTheScreen();
    });
    expect(field('Password')).toHaveProp('secureTextEntry', true);
    expect(field('Confirm password')).toHaveProp('secureTextEntry', true);
    expect(field('Email')).toHaveProp('keyboardType', 'email-address');
  });

  it('shows every required-field error on an empty submit and does not call the API', async () => {
    await renderForm();

    await submit();

    [
      ValidationMessages.firstNameRequired,
      ValidationMessages.lastNameRequired,
      ValidationMessages.usernameRequired,
      ValidationMessages.emailRequired,
      ValidationMessages.passwordRequired,
      ValidationMessages.confirmPasswordRequired,
    ].forEach((message) => expect(screen.getByText(message)).toBeOnTheScreen());
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(screen.queryByTestId('register-error')).toBeNull();
  });

  it('shows the invalid-email, short-password and mismatch errors from validateRegistration', async () => {
    await renderForm();

    await fill({
      'First name': 'Ada',
      'Last name': 'Lovelace',
      Username: 'ada.lovelace',
      Email: 'ada@example',
      Password: 'short',
      'Confirm password': 'different',
    });
    await submit();

    expect(screen.getByText(ValidationMessages.emailInvalid)).toBeOnTheScreen();
    expect(screen.getByText(ValidationMessages.passwordTooShort)).toBeOnTheScreen();
    expect(screen.getByText(ValidationMessages.passwordsDoNotMatch)).toBeOnTheScreen();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('clears a field error when that field is edited', async () => {
    await renderForm();
    await submit();

    await fill({ Email: 'ada@example.com' });

    expect(screen.queryByText(ValidationMessages.emailRequired)).toBeNull();
    expect(screen.getByText(ValidationMessages.firstNameRequired)).toBeOnTheScreen();
  });

  it('sends the trimmed profile fields and the exact password to the registerUser mutation', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(registerResponse, 201));
    await renderForm();

    await fill({
      'First name': '  Ada ',
      'Last name': ' Lovelace',
      Username: ' ada.lovelace ',
      Email: ' ada@example.com ',
      Password: PASSWORD,
      'Confirm password': PASSWORD,
    });
    await submit();
    await waitFor(() => expect(onRegistered).toHaveBeenCalled());

    const request = fetchSpy.mock.calls[0][0] as Request;
    expect(request.url).toBe('https://dummyjson.com/users/add');
    expect(await request.json()).toEqual({ ...valid, password: ' analytical1 ' });
  });

  it('reports success with the username only — no sign-in, no session, no password kept', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(registerResponse, 201));
    await renderForm();

    await fillValid();
    await submit();
    await waitForAttemptToSettle();

    expect(onRegistered).toHaveBeenCalledTimes(1);
    expect(onRegistered).toHaveBeenCalledWith('ada.lovelace');
    expect(JSON.stringify(onRegistered.mock.calls)).not.toContain('analytical1');
    expect(dispatchSpy.mock.calls.some(([action]) => signedIn.match(action as Parameters<typeof signedIn.match>[0]))).toBe(false);
    expect(store.getState().auth).toEqual({ status: 'signedOut', user: null });
    expect(secureStore.setItemAsync).not.toHaveBeenCalled();
    expect(JSON.stringify(store.getState())).not.toContain('analytical1');
    expect(field('Confirm password')).toHaveDisplayValue('');
  });

  it('shows a friendly error, keeps the user on the form and clears the passwords when the API fails', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ message: 'Bad request', password: PASSWORD }, 400));
    await renderForm();

    await fillValid();
    await submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(AuthErrorMessages.registrationRejected, {
      exact: false,
    });
    await waitForAttemptToSettle();
    expect(onRegistered).not.toHaveBeenCalled();
    expect(field('Confirm password')).toHaveDisplayValue('');
    expect(field('Username')).toHaveDisplayValue('ada.lovelace');
    expect(screen.queryByText(/analytical1/)).toBeNull();
  });

  it('shows a busy, disabled button and read-only fields while registering (no duplicate submits)', async () => {
    let respond: (response: Response) => void = () => undefined;
    fetchSpy.mockImplementation(() => new Promise<Response>((resolve) => (respond = resolve)));
    await renderForm();

    await fillValid();
    await submit();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create account' })).toBeBusy());
    expect(screen.getByRole('button', { name: 'Create account' })).toBeDisabled();
    expect(field('Email')).toHaveProp('editable', false);

    await submit(); // ignored while loading
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    respond(jsonResponse(registerResponse, 201));
    await waitForAttemptToSettle();
    expect(onRegistered).toHaveBeenCalledTimes(1);
  });
});
