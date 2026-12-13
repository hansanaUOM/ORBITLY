import { AuthErrorMessages, authApi, SESSION_EXPIRES_IN_MINS } from '@/features/auth/api/auth-api';
import type { AuthUser } from '@/features/auth/types';
import { baseApi } from '@/services/api/base-api';
import { setupStore as setupAppStore, type AppStore } from '@/store';

// Fixtures mirror real DummyJSON responses (checked live on 2026-12-13); tokens are fake.
const ACCESS_TOKEN = 'eyJhbGciOi.access-token-payload.sig';
const REFRESH_TOKEN = 'eyJhbGciOi.refresh-token-payload.sig';
const PASSWORD = ' emilys pass ';

const expectedUser: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: 'https://dummyjson.com/icon/emilys/128',
};

const loginResponse = {
  ...expectedUser,
  gender: 'female',
  accessToken: ACCESS_TOKEN,
  refreshToken: REFRESH_TOKEN,
};

// /auth/me returns the full user record (28 fields), including `password`.
const meResponse = {
  ...expectedUser,
  maidenName: '',
  age: 28,
  gender: 'female',
  phone: '+81 965-431-3024',
  password: 'emilyspass',
  birthDate: '1996-5-30',
  address: { city: 'Phoenix' },
  role: 'admin',
};

const registration = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  username: 'ada.lovelace',
  email: 'ada@example.com',
  password: 'analytical1',
};

// /users/add echoes the submitted data — including the password — plus defaults.
const registerResponse = {
  id: 209,
  ...registration,
  maidenName: '',
  age: null,
  gender: '',
  image: '',
  hair: { color: '', type: '' },
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

let fetchSpy: jest.SpiedFunction<typeof fetch>;
let consoleSpies: jest.SpyInstance[];
const createdStores: AppStore[] = [];

function setupStore(): AppStore {
  const store = setupAppStore();
  createdStores.push(store);
  return store;
}

const lastRequest = () => fetchSpy.mock.calls[fetchSpy.mock.calls.length - 1][0] as Request;
const stateText = (store: AppStore) => JSON.stringify(store.getState());

beforeEach(() => {
  fetchSpy = jest.spyOn(globalThis, 'fetch');
  consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
    jest.spyOn(console, method).mockImplementation(() => undefined)
  );
});

afterEach(async () => {
  createdStores.splice(0).forEach((store) => store.dispatch(baseApi.util.resetApiState()));
  // RTK's autoBatchEnhancer uses requestAnimationFrame (setTimeout(0) under Jest): let it flush.
  await new Promise((resolve) => setTimeout(resolve, 0));
  fetchSpy.mockRestore();
  // The auth API must never log (responses contain tokens or passwords).
  consoleSpies.forEach((spy) => {
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('login', () => {
  it('POSTs the credentials to /auth/login with the password exactly as typed', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(loginResponse));
    const store = setupStore();

    await store.dispatch(authApi.endpoints.login.initiate({ username: 'emilys', password: PASSWORD }));

    const request = lastRequest();
    expect(request.method).toBe('POST');
    expect(request.url).toBe('https://dummyjson.com/auth/login');
    expect(request.headers.get('Content-Type')).toBe('application/json');
    expect(await request.json()).toEqual({
      username: 'emilys',
      password: ' emilys pass ', // not trimmed or normalised
      expiresInMins: SESSION_EXPIRES_IN_MINS,
    });
  });

  it('returns only the AuthUser profile (no tokens, gender or extra fields)', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(loginResponse));
    const store = setupStore();

    const result = await store.dispatch(
      authApi.endpoints.login.initiate({ username: 'emilys', password: 'emilyspass' })
    );

    expect(result.data).toEqual(expectedUser);
    expect(Object.keys(result.data ?? {}).sort()).toEqual(Object.keys(expectedUser).sort());
  });

  it('keeps tokens and the password out of the Redux state', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(loginResponse));
    const store = setupStore();

    await store.dispatch(authApi.endpoints.login.initiate({ username: 'emilys', password: PASSWORD }));

    const mutations = Object.values(store.getState().api.mutations);
    expect(mutations).toHaveLength(1);
    expect(mutations[0]?.data).toEqual(expectedUser);
    const state = stateText(store);
    expect(state).not.toContain(ACCESS_TOKEN);
    expect(state).not.toContain(REFRESH_TOKEN);
    expect(state).not.toContain('emilys pass');
    expect(state).not.toContain('gender');
  });

  it('maps "Invalid credentials" (HTTP 400) to a safe message', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ message: 'Invalid credentials' }, 400));
    const store = setupStore();

    const result = await store.dispatch(
      authApi.endpoints.login.initiate({ username: 'emilys', password: 'wrong-password' })
    );

    expect(result.error).toEqual({ status: 400, data: { message: AuthErrorMessages.invalidCredentials } });
    expect(stateText(store)).not.toContain('wrong-password');
  });

  it('maps server errors to a generic sign-in failure without the response body', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ message: 'boom', echo: PASSWORD }, 500));
    const store = setupStore();

    const result = await store.dispatch(authApi.endpoints.login.initiate({ username: 'emilys', password: PASSWORD }));

    expect(result.error).toEqual({ status: 500, data: { message: AuthErrorMessages.signInFailed } });
    expect(stateText(store)).not.toContain('emilys pass');
  });

  it.each([
    ['missing tokens', { ...expectedUser }],
    ['empty access token', { ...loginResponse, accessToken: '' }],
    ['missing refresh token', { ...loginResponse, refreshToken: undefined }],
    ['non-numeric id', { ...loginResponse, id: '1' }],
    ['missing username', { ...loginResponse, username: undefined }],
    ['an array body', [loginResponse]],
  ])('rejects an incomplete successful response (%s)', async (_label, body) => {
    fetchSpy.mockResolvedValue(jsonResponse(body));
    const store = setupStore();

    const result = await store.dispatch(
      authApi.endpoints.login.initiate({ username: 'emilys', password: 'emilyspass' })
    );

    expect(result.data).toBeUndefined();
    expect(result.error).toEqual({ status: 'CUSTOM_ERROR', error: AuthErrorMessages.invalidResponse });
    expect(stateText(store)).not.toContain(ACCESS_TOKEN);
  });

  it('turns a non-JSON body into a safe invalid-response error (raw text dropped)', async () => {
    fetchSpy.mockResolvedValue(new Response(`<html>${ACCESS_TOKEN}</html>`, { status: 200 }));
    const store = setupStore();

    const result = await store.dispatch(
      authApi.endpoints.login.initiate({ username: 'emilys', password: 'emilyspass' })
    );

    expect(result.error).toEqual({ status: 'CUSTOM_ERROR', error: AuthErrorMessages.invalidResponse });
    expect(stateText(store)).not.toContain(ACCESS_TOKEN);
  });

  it('reports network failures with a safe message', async () => {
    fetchSpy.mockRejectedValue(new TypeError('Network request failed'));
    const store = setupStore();

    const result = await store.dispatch(authApi.endpoints.login.initiate({ username: 'emilys', password: PASSWORD }));

    expect(result.error).toEqual({ status: 'FETCH_ERROR', error: AuthErrorMessages.network });
  });
});

describe('registerUser (simulated by DummyJSON)', () => {
  it('POSTs the registration fields to /users/add', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(registerResponse, 201));
    const store = setupStore();

    await store.dispatch(authApi.endpoints.registerUser.initiate(registration));

    const request = lastRequest();
    expect(request.method).toBe('POST');
    expect(request.url).toBe('https://dummyjson.com/users/add');
    expect(await request.json()).toEqual(registration);
  });

  it('returns a safe AuthUser without the echoed password or extra fields', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(registerResponse, 201));
    const store = setupStore();

    const result = await store.dispatch(authApi.endpoints.registerUser.initiate(registration));

    expect(result.data).toEqual<AuthUser>({
      id: 209,
      username: 'ada.lovelace',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
      image: '',
    });
    const state = stateText(store);
    expect(state).not.toContain('analytical1');
    expect(state).not.toContain('password');
    expect(state).not.toContain('hair');
  });

  it('rejects an invalid successful response', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ ...registerResponse, id: undefined }, 201));
    const store = setupStore();

    const result = await store.dispatch(authApi.endpoints.registerUser.initiate(registration));

    expect(result.error).toEqual({ status: 'CUSTOM_ERROR', error: AuthErrorMessages.invalidResponse });
    expect(stateText(store)).not.toContain('analytical1');
  });

  it.each([
    [400, AuthErrorMessages.registrationRejected],
    [503, AuthErrorMessages.registrationUnavailable],
  ])('maps HTTP %d to a safe message without the (password-echoing) body', async (status, message) => {
    fetchSpy.mockResolvedValue(jsonResponse({ message: 'error', ...registration }, status));
    const store = setupStore();

    const result = await store.dispatch(authApi.endpoints.registerUser.initiate(registration));

    expect(result.error).toEqual({ status, data: { message } });
    expect(stateText(store)).not.toContain('analytical1');
  });
});

describe('getCurrentUser', () => {
  it('GETs /auth/me with the access token as a Bearer header (not in the URL)', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(meResponse));
    const store = setupStore();

    await store.dispatch(authApi.endpoints.getCurrentUser.initiate(ACCESS_TOKEN));

    const request = lastRequest();
    expect(request.method).toBe('GET');
    expect(request.url).toBe('https://dummyjson.com/auth/me');
    expect(request.url).not.toContain(ACCESS_TOKEN);
    expect(request.headers.get('Authorization')).toBe(`Bearer ${ACCESS_TOKEN}`);
  });

  it('returns only the AuthUser fields from the full user record (password dropped)', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(meResponse));
    const store = setupStore();

    const result = await store.dispatch(authApi.endpoints.getCurrentUser.initiate(ACCESS_TOKEN));

    expect(result.data).toEqual(expectedUser);
  });

  it('keeps the access token (its argument) and the password out of the Redux state', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(meResponse));
    const store = setupStore();

    await store.dispatch(authApi.endpoints.getCurrentUser.initiate(ACCESS_TOKEN));

    const state = stateText(store);
    expect(state).not.toContain(ACCESS_TOKEN);
    expect(state).not.toContain('emilyspass');
    expect(store.getState().api.queries).toEqual({});
  });

  it.each([
    [401, AuthErrorMessages.sessionExpired],
    [500, AuthErrorMessages.profileUnavailable],
  ])('maps HTTP %d to a safe message', async (status, message) => {
    fetchSpy.mockResolvedValue(jsonResponse({ message: 'Invalid/Expired Token!' }, status));
    const store = setupStore();

    const result = await store.dispatch(authApi.endpoints.getCurrentUser.initiate(ACCESS_TOKEN));

    expect(result.error).toEqual({ status, data: { message } });
  });

  it('rejects a response without the required profile fields', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ id: 1 }));
    const store = setupStore();

    const result = await store.dispatch(authApi.endpoints.getCurrentUser.initiate(ACCESS_TOKEN));

    expect(result.error).toEqual({ status: 'CUSTOM_ERROR', error: AuthErrorMessages.invalidResponse });
  });
});

describe('endpoint design', () => {
  it('exposes the planned endpoints, all as mutations (arguments never stored in state)', () => {
    expect(Object.keys(authApi.endpoints)).toEqual(
      expect.arrayContaining(['login', 'registerUser', 'getCurrentUser'])
    );
    expect(authApi.endpoints.login.useMutation).toBeDefined();
    expect(authApi.endpoints.registerUser.useMutation).toBeDefined();
    expect(authApi.endpoints.getCurrentUser.useMutation).toBeDefined();
  });
});
