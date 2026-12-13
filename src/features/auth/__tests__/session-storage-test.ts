import * as SecureStore from 'expo-secure-store';

import {
  clearSession,
  loadSession,
  replaceSession,
  saveSession,
  SESSION_STORAGE_KEY,
  WRITE_WAIT_LIMIT_MS,
} from '@/features/auth/session-storage';
import type { Session } from '@/features/auth/types';
import { SecureStorageError } from '@/services/storage/secure-storage';

// Expo documents no official Jest mock for SecureStore, so this is a small explicit in-memory mock
// with the same async API (getItemAsync resolves null when the key is missing).
jest.mock('expo-secure-store', () => {
  const entries = new Map<string, string>();
  return {
    __entries: entries,
    getItemAsync: jest.fn(async (key: string) => entries.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      entries.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      entries.delete(key);
    }),
  };
});

type MockedSecureStore = typeof SecureStore & { __entries: Map<string, string> };
const store = SecureStore as MockedSecureStore;
const getItemAsync = jest.mocked(SecureStore.getItemAsync);
const setItemAsync = jest.mocked(SecureStore.setItemAsync);
const deleteItemAsync = jest.mocked(SecureStore.deleteItemAsync);

// Shaped like a DummyJSON /auth/login result (tokens shortened; not real credentials).
const session: Session = {
  accessToken: 'header.access-payload.signature',
  refreshToken: 'header.refresh-payload.signature',
  user: {
    id: 1,
    username: 'emilys',
    firstName: 'Emily',
    lastName: 'Johnson',
    email: 'emily.johnson@x.dummyjson.com',
    image: 'https://dummyjson.com/icon/emilys/128',
  },
};

const storeRaw = (value: string) => store.__entries.set(SESSION_STORAGE_KEY, value);
const nativeError = () => new Error('Keychain unavailable');

let consoleSpies: jest.SpyInstance[];

beforeEach(() => {
  store.__entries.clear();
  jest.clearAllMocks();
  consoleSpies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
    jest.spyOn(console, method).mockImplementation(() => undefined)
  );
});

afterEach(() => {
  // Nothing in the session module may log (tokens or session data must never reach logs).
  consoleSpies.forEach((spy) => {
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('saveSession', () => {
  it('writes the serialized session under the "orbitly.session" key', async () => {
    await saveSession(session);

    expect(SESSION_STORAGE_KEY).toBe('orbitly.session');
    expect(SESSION_STORAGE_KEY).toMatch(/^[A-Za-z0-9._-]+$/); // SecureStore key rule
    expect(setItemAsync).toHaveBeenCalledTimes(1);
    expect(setItemAsync).toHaveBeenCalledWith('orbitly.session', expect.any(String));
    expect(JSON.parse(setItemAsync.mock.calls[0][1])).toEqual(session);
  });

  it('stores only the tokens and the minimal profile — never a password or extra fields', async () => {
    const withExtras = {
      ...session,
      password: 'emilyspass',
      user: { ...session.user, password: 'emilyspass', gender: 'female' },
    } as Session;

    await saveSession(withExtras);

    const written = setItemAsync.mock.calls[0][1];
    expect(written).not.toContain('password');
    expect(written).not.toContain('emilyspass');
    expect(JSON.parse(written)).toEqual(session);
  });

  it('rejects (does not report success) when SecureStore cannot store the value', async () => {
    setItemAsync.mockRejectedValueOnce(nativeError());

    await expect(saveSession(session)).rejects.toBeInstanceOf(SecureStorageError);
    await expect(loadSession()).resolves.toBeNull();
  });
});

describe('loadSession', () => {
  it('returns the session that was saved', async () => {
    await saveSession(session);

    await expect(loadSession()).resolves.toEqual(session);
  });

  it('returns null when no session is stored', async () => {
    await expect(loadSession()).resolves.toBeNull();
    expect(getItemAsync).toHaveBeenCalledWith('orbitly.session');
    expect(deleteItemAsync).not.toHaveBeenCalled();
  });

  it('deletes malformed JSON and returns null', async () => {
    storeRaw('{"accessToken": "abc", ');

    await expect(loadSession()).resolves.toBeNull();
    expect(deleteItemAsync).toHaveBeenCalledWith('orbitly.session');
    expect(store.__entries.has(SESSION_STORAGE_KEY)).toBe(false);
  });

  it.each([
    ['a JSON string', '"just a string"'],
    ['null', 'null'],
    ['an array', '[1, 2, 3]'],
    ['an object without tokens', JSON.stringify({ user: session.user })],
  ])('deletes valid JSON with an invalid session shape (%s) and returns null', async (_label, raw) => {
    storeRaw(raw);

    await expect(loadSession()).resolves.toBeNull();
    expect(deleteItemAsync).toHaveBeenCalledWith('orbitly.session');
    expect(store.__entries.has(SESSION_STORAGE_KEY)).toBe(false);
  });

  it.each([
    ['missing access token', { ...session, accessToken: undefined }],
    ['empty access token', { ...session, accessToken: '' }],
    ['non-string refresh token', { ...session, refreshToken: 123 }],
    ['missing refresh token', { accessToken: session.accessToken, user: session.user }],
  ])('rejects a session with a %s', async (_label, stored) => {
    storeRaw(JSON.stringify(stored));

    await expect(loadSession()).resolves.toBeNull();
    expect(store.__entries.has(SESSION_STORAGE_KEY)).toBe(false);
  });

  it.each([
    ['missing user', { ...session, user: undefined }],
    ['non-integer id', { ...session, user: { ...session.user, id: '1' } }],
    ['empty username', { ...session, user: { ...session.user, username: '' } }],
    ['missing firstName', { ...session, user: { ...session.user, firstName: undefined } }],
    ['non-string lastName', { ...session, user: { ...session.user, lastName: null } }],
    ['missing email', { ...session, user: { ...session.user, email: undefined } }],
    ['non-string image', { ...session, user: { ...session.user, image: 42 } }],
  ])('rejects a session whose user has a %s', async (_label, stored) => {
    storeRaw(JSON.stringify(stored));

    await expect(loadSession()).resolves.toBeNull();
    expect(store.__entries.has(SESSION_STORAGE_KEY)).toBe(false);
  });

  it('returns only known fields, never partial or extra stored data', async () => {
    storeRaw(JSON.stringify({ ...session, password: 'x', user: { ...session.user, password: 'y' } }));

    const loaded = await loadSession();

    expect(loaded).toEqual(session);
    expect(JSON.stringify(loaded)).not.toContain('password');
  });

  it('rejects with SecureStorageError (not null) when SecureStore cannot be read', async () => {
    await saveSession(session);
    getItemAsync.mockRejectedValueOnce(nativeError());

    const result = loadSession();

    await expect(result).rejects.toBeInstanceOf(SecureStorageError);
    await expect(result).rejects.toMatchObject({ operation: 'get', key: 'orbitly.session' });
    // The stored session is untouched, so a later read can still restore it.
    expect(deleteItemAsync).not.toHaveBeenCalled();
    await expect(loadSession()).resolves.toEqual(session);
  });

  it('rejects when deleting a corrupt entry fails, instead of reporting "no session"', async () => {
    storeRaw('not json');
    deleteItemAsync.mockRejectedValueOnce(nativeError());

    await expect(loadSession()).rejects.toMatchObject({ operation: 'delete' });
  });
});

describe('clearSession', () => {
  it('deletes the session entry', async () => {
    await saveSession(session);

    await clearSession();

    expect(deleteItemAsync).toHaveBeenCalledWith('orbitly.session');
    await expect(loadSession()).resolves.toBeNull();
  });

  it('rejects (does not report success) when SecureStore cannot delete the entry', async () => {
    await saveSession(session);
    deleteItemAsync.mockRejectedValueOnce(nativeError());

    await expect(clearSession()).rejects.toBeInstanceOf(SecureStorageError);
    await expect(loadSession()).resolves.toEqual(session);
  });
});

describe('storage errors', () => {
  it('never include the stored value or tokens in the error message', async () => {
    setItemAsync.mockRejectedValueOnce(nativeError());

    const error = await saveSession(session).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(SecureStorageError);
    const message = (error as SecureStorageError).message;
    expect(message).not.toContain(session.accessToken);
    expect(message).not.toContain(session.refreshToken);
    expect(message).toContain('orbitly.session');
  });
});

describe('replaceSession (token refresh, T17)', () => {
  const refreshed: Session = { ...session, accessToken: 'header.new-access.sig', refreshToken: 'header.new-refresh.sig' };

  it('replaces the session when the stored one is still the session being refreshed', async () => {
    await saveSession(session);

    await expect(replaceSession(session.refreshToken, refreshed)).resolves.toBe(true);
    await expect(loadSession()).resolves.toEqual(refreshed);
  });

  it('writes nothing when the session was deleted meanwhile (logout)', async () => {
    await expect(replaceSession(session.refreshToken, refreshed)).resolves.toBe(false);
    expect(setItemAsync).not.toHaveBeenCalled();
    await expect(loadSession()).resolves.toBeNull();
  });

  it('writes nothing when a different session was saved meanwhile (new login or refresh)', async () => {
    const newer: Session = { ...session, refreshToken: 'header.newer-refresh.sig' };
    await saveSession(newer);
    setItemAsync.mockClear();

    await expect(replaceSession(session.refreshToken, refreshed)).resolves.toBe(false);
    expect(setItemAsync).not.toHaveBeenCalled();
    await expect(loadSession()).resolves.toEqual(newer);
  });

  it('rejects and keeps the old session when SecureStore cannot store the new one', async () => {
    await saveSession(session);
    setItemAsync.mockRejectedValueOnce(nativeError());

    await expect(replaceSession(session.refreshToken, refreshed)).rejects.toBeInstanceOf(SecureStorageError);
    await expect(loadSession()).resolves.toEqual(session);
  });

  it('runs after a logout requested earlier, so it cannot resurrect the deleted session', async () => {
    await saveSession(session);
    let finishDelete: () => void = () => undefined;
    deleteItemAsync.mockImplementationOnce(
      (key) =>
        new Promise<void>((resolve) => {
          finishDelete = () => {
            store.__entries.delete(key);
            resolve();
          };
        })
    );

    const logout = clearSession(); // native delete still in progress…
    const replace = replaceSession(session.refreshToken, refreshed); // …when the refresh finishes
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(getItemAsync).not.toHaveBeenCalled(); // waits for the delete instead of reading the old session
    finishDelete();

    await logout;
    await expect(replace).resolves.toBe(false);
    await expect(loadSession()).resolves.toBeNull();
  });

  it('a logout requested after it runs afterwards, so the session ends up deleted', async () => {
    await saveSession(session);

    const replace = replaceSession(session.refreshToken, refreshed);
    const logout = clearSession();

    await expect(replace).resolves.toBe(true);
    await logout;
    await expect(loadSession()).resolves.toBeNull();
  });

  it('does not let a write that never settles block later writes forever', async () => {
    jest.useFakeTimers();
    try {
      setItemAsync.mockImplementationOnce(() => new Promise<void>(() => undefined)); // hangs
      void saveSession(session);

      const logout = clearSession();
      await jest.advanceTimersByTimeAsync(WRITE_WAIT_LIMIT_MS);

      await expect(logout).resolves.toBeUndefined();
      expect(deleteItemAsync).toHaveBeenCalledWith(SESSION_STORAGE_KEY);
    } finally {
      jest.useRealTimers();
    }
  });

  it('reads are never queued behind writes (launch restore stays immediate)', async () => {
    await saveSession(session);
    setItemAsync.mockImplementationOnce(() => new Promise<void>(() => undefined)); // hangs
    void saveSession(refreshed);

    await expect(loadSession()).resolves.toEqual(session);
  });
});
