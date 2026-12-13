import { configureStore, type Action, type Middleware } from '@reduxjs/toolkit';
import * as SecureStore from 'expo-secure-store';

import { authApi } from '@/features/auth/api/auth-api';
import { authReducer } from '@/features/auth/auth-slice';
import { baseApi } from '@/services/api/base-api';
import { REDACTED, redactSensitiveActionArgs, SENSITIVE_ENDPOINTS } from '@/store/devtools';
import { resetSecureStoreMock, type SecureStoreMock } from '@/test-utils/secure-store-mock';

jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);

const PASSWORD = 'emilyspass';
const ACCESS_TOKEN = 'eyJhbGciOi.access-token-payload.sig';

/** Builds a store like the app's, plus a middleware that records every dispatched action. */
function storeRecordingActions() {
  const actions: Action[] = [];
  const recorder: Middleware = () => (next) => (action) => {
    actions.push(action as Action);
    return next(action);
  };
  const store = configureStore({
    reducer: { [baseApi.reducerPath]: baseApi.reducer, auth: authReducer },
    middleware: (getDefault) => getDefault().concat(baseApi.middleware, recorder),
  });
  return { store, actions };
}

let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  resetSecureStoreMock(SecureStore as unknown as SecureStoreMock);
  fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(
    new Response(
      JSON.stringify({
        id: 1,
        username: 'emilys',
        firstName: 'Emily',
        lastName: 'Johnson',
        email: 'emily.johnson@x.dummyjson.com',
        image: 'https://dummyjson.com/icon/emilys/128',
        accessToken: ACCESS_TOKEN,
        refreshToken: 'refresh',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  );
});

afterEach(async () => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  fetchSpy.mockRestore();
});

describe('Redux DevTools action sanitizer', () => {
  it('finding: real login actions carry the password in meta.arg.originalArgs (not in state)', async () => {
    const { store, actions } = storeRecordingActions();

    await store.dispatch(authApi.endpoints.login.initiate({ username: 'emilys', password: PASSWORD }));

    const loginActions = actions.filter((action) => JSON.stringify(action).includes('"endpointName":"login"'));
    expect(loginActions.length).toBeGreaterThanOrEqual(2); // pending + fulfilled
    expect(loginActions.some((action) => JSON.stringify(action).includes(PASSWORD))).toBe(true);
    // ...while the Redux state itself never contains it (T12).
    expect(JSON.stringify(store.getState())).not.toContain(PASSWORD);
    store.dispatch(baseApi.util.resetApiState());
  });

  it('redacts the arguments of every real login action, leaving the rest of the action intact', async () => {
    const { store, actions } = storeRecordingActions();

    await store.dispatch(authApi.endpoints.login.initiate({ username: 'emilys', password: PASSWORD }));

    actions.forEach((action) => {
      const sanitized = redactSensitiveActionArgs(action);
      const text = JSON.stringify(sanitized);
      expect(text).not.toContain(PASSWORD);
      expect(text).not.toContain(ACCESS_TOKEN);
      expect(sanitized.type).toBe(action.type);
    });
    const pending = actions.find((action) => action.type.endsWith('/pending'));
    expect(pending).toBeDefined();
    expect(redactSensitiveActionArgs(pending as Action)).toMatchObject({
      meta: { arg: { endpointName: 'login', originalArgs: REDACTED } },
    });
    store.dispatch(baseApi.util.resetApiState());
  });

  it('redacts the password from real registerUser actions (T14)', async () => {
    const { store, actions } = storeRecordingActions();
    fetchSpy.mockResolvedValue(
      // /users/add echoes the password in its response.
      new Response(
        JSON.stringify({
          id: 209,
          firstName: 'Ada',
          lastName: 'Lovelace',
          username: 'ada.lovelace',
          email: 'ada@example.com',
          image: '',
          password: 'analytical1',
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await store.dispatch(
      authApi.endpoints.registerUser.initiate({
        firstName: 'Ada',
        lastName: 'Lovelace',
        username: 'ada.lovelace',
        email: 'ada@example.com',
        password: 'analytical1',
      })
    );

    const registerActions = actions.filter((action) => JSON.stringify(action).includes('"endpointName":"registerUser"'));
    expect(registerActions.length).toBeGreaterThanOrEqual(2);
    // The raw actions carry the password (finding)...
    expect(registerActions.some((action) => JSON.stringify(action).includes('analytical1'))).toBe(true);
    // ...the sanitized versions shown to DevTools do not, and neither does the state.
    registerActions.forEach((action) => {
      expect(JSON.stringify(redactSensitiveActionArgs(action))).not.toContain('analytical1');
    });
    expect(JSON.stringify(store.getState())).not.toContain('analytical1');
    store.dispatch(baseApi.util.resetApiState());
  });

  it('redacts the refresh token from real refreshSession actions, and no token reaches the state (T17)', async () => {
    const OLD_REFRESH = 'eyJhbGciOi.old-refresh-token.sig';
    const NEW_ACCESS = 'eyJhbGciOi.new-access-token.sig';
    const NEW_REFRESH = 'eyJhbGciOi.new-refresh-token.sig';
    const user = {
      id: 1,
      username: 'emilys',
      firstName: 'Emily',
      lastName: 'Johnson',
      email: 'emily.johnson@x.dummyjson.com',
      image: 'https://dummyjson.com/icon/emilys/128',
    };
    const secureStore = SecureStore as unknown as SecureStoreMock;
    secureStore.__entries.set(
      'orbitly.session',
      JSON.stringify({ accessToken: ACCESS_TOKEN, refreshToken: OLD_REFRESH, user })
    );
    const { store, actions } = storeRecordingActions();
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify({ accessToken: NEW_ACCESS, refreshToken: NEW_REFRESH }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const result = await store.dispatch(authApi.endpoints.refreshSession.initiate({ refreshToken: OLD_REFRESH, user }));

    expect(result.data).toEqual(user);
    const refreshActions = actions.filter((action) => JSON.stringify(action).includes('"endpointName":"refreshSession"'));
    expect(refreshActions.length).toBeGreaterThanOrEqual(2);
    expect(refreshActions.some((action) => JSON.stringify(action).includes(OLD_REFRESH))).toBe(true); // raw (finding)
    refreshActions.forEach((action) => {
      const sanitized = JSON.stringify(redactSensitiveActionArgs(action));
      [OLD_REFRESH, NEW_ACCESS, NEW_REFRESH].forEach((token) => expect(sanitized).not.toContain(token));
    });
    [ACCESS_TOKEN, OLD_REFRESH, NEW_ACCESS, NEW_REFRESH].forEach((token) => {
      expect(JSON.stringify(store.getState())).not.toContain(token);
    });
    store.dispatch(baseApi.util.resetApiState());
  });

  it('does not mutate the original action that reducers receive', () => {
    const action = {
      type: 'api/executeMutation/pending',
      meta: { arg: { endpointName: 'getCurrentUser', originalArgs: ACCESS_TOKEN } },
    };

    const sanitized = redactSensitiveActionArgs(action);

    expect(sanitized.meta.arg.originalArgs).toBe(REDACTED);
    expect(action.meta.arg.originalArgs).toBe(ACCESS_TOKEN);
  });

  it('leaves unrelated actions and non-sensitive endpoints unchanged (same object)', () => {
    const plain = { type: 'auth/signedOut' };
    const other = { type: 'api/executeQuery/pending', meta: { arg: { endpointName: 'getNews', originalArgs: { limit: 10 } } } };

    expect(redactSensitiveActionArgs(plain)).toBe(plain);
    expect(redactSensitiveActionArgs(other)).toBe(other);
  });

  it('covers every auth endpoint that takes secrets', () => {
    expect([...SENSITIVE_ENDPOINTS].sort()).toEqual(['getCurrentUser', 'login', 'refreshSession', 'registerUser']);
    SENSITIVE_ENDPOINTS.forEach((name) => {
      expect(Object.keys(authApi.endpoints)).toContain(name);
    });
  });
});
