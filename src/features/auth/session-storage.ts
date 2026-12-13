import { parseSession } from '@/features/auth/auth-parsers';
import type { Session } from '@/features/auth/types';
import { deleteSecureItem, getSecureItem, setSecureItem } from '@/services/storage/secure-storage';

/** SecureStore key for the session (letters, digits and `.` only — valid SecureStore key). */
export const SESSION_STORAGE_KEY = 'orbitly.session';

/*
 * Error contract (consumed by session restoration, T15):
 * - No session stored                → `loadSession()` resolves `null`.
 * - Stored data corrupt / wrong shape → the entry is deleted, then `loadSession()` resolves `null`.
 * - SecureStore itself fails          → the promise REJECTS with `SecureStorageError`, so a
 *   temporary storage problem is never mistaken for "signed out".
 * `saveSession` / `clearSession` likewise reject when the native operation fails.
 * Nothing here logs tokens, the serialized session, or passwords.
 *
 * Write ordering (T17): `saveSession`, `replaceSession` and `clearSession` run one after another,
 * in call order. A refresh that finishes late (`replaceSession`) therefore can't interleave with a
 * logout's delete or a new login's save: it sees their result and declines to write instead of
 * resurrecting or overwriting a session. Reads (`loadSession`) are not queued, so launch-time
 * restoration never waits behind a write. A write waits at most `WRITE_WAIT_LIMIT_MS` for the
 * previous one, so a SecureStore call that never settles can't block logout or login forever.
 */

/** Longest a session write waits for the previous one before running anyway. */
export const WRITE_WAIT_LIMIT_MS = 5_000;

let lastWrite: Promise<unknown> = Promise.resolve();
let pendingWrites = 0;

function settledOrTimedOut(previous: Promise<unknown>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    const done = () => {
      clearTimeout(timer);
      resolve();
    };
    previous.then(done, done);
  });
}

/** Runs `write` after the previously requested session write has settled (or timed out). */
function serializedWrite<T>(write: () => Promise<T>): Promise<T> {
  // No write in progress: start immediately (no extra async hop), otherwise wait for it.
  const result = pendingWrites === 0 ? write() : settledOrTimedOut(lastWrite, WRITE_WAIT_LIMIT_MS).then(write);
  pendingWrites += 1;
  const settled = result.then(
    () => undefined,
    () => undefined // a failed write must not block later ones
  );
  lastWrite = settled.then(() => {
    pendingWrites -= 1;
  });
  return result;
}

function toStoredSession({ accessToken, refreshToken, user }: Session): Session {
  return {
    accessToken,
    refreshToken,
    user: {
      id: user.id,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      image: user.image,
    },
  };
}

async function readStoredSession(): Promise<Session | null> {
  const stored = await getSecureItem(SESSION_STORAGE_KEY);
  if (stored === null) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(stored);
  } catch {
    parsed = undefined;
  }

  const session = parseSession(parsed);
  if (!session) {
    // Corrupt or outdated data: remove it so it can't affect the next launch.
    await deleteSecureItem(SESSION_STORAGE_KEY);
    return null;
  }
  return session;
}

/**
 * Saves the session to SecureStore. Only the known fields are written (extra properties such as a
 * password that reached this function at runtime are dropped). Rejects if the value can't be stored.
 */
export function saveSession(session: Session): Promise<void> {
  return serializedWrite(() => setSecureItem(SESSION_STORAGE_KEY, JSON.stringify(toStoredSession(session))));
}

/**
 * Compare-and-replace for token refresh (T17): writes `next` only if the stored session still has
 * `expectedRefreshToken` — i.e. it is still the session the refresh started from. Resolves `false`
 * (and writes nothing) if it was deleted (logout) or replaced (new login/refresh) in the meantime.
 * Rejects with `SecureStorageError` if SecureStore fails; the stored session is then left as it was.
 */
export function replaceSession(expectedRefreshToken: string, next: Session): Promise<boolean> {
  return serializedWrite(async () => {
    const current = await readStoredSession();
    if (current?.refreshToken !== expectedRefreshToken) {
      return false;
    }
    await setSecureItem(SESSION_STORAGE_KEY, JSON.stringify(toStoredSession(next)));
    return true;
  });
}

/**
 * Loads and validates the stored session. Resolves `null` if there is none or it was corrupt
 * (corrupt entries are deleted). Rejects with `SecureStorageError` if SecureStore fails.
 */
export function loadSession(): Promise<Session | null> {
  return readStoredSession();
}

/** Removes the stored session. Rejects with `SecureStorageError` if it can't be deleted. */
export function clearSession(): Promise<void> {
  return serializedWrite(() => deleteSecureItem(SESSION_STORAGE_KEY));
}
