import type { AuthUser, Session } from '@/features/auth/types';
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
 */

const isNonEmptyString = (value: unknown): value is string => typeof value === 'string' && value.length > 0;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Rebuilds an `AuthUser` with only the known fields, or returns null if any field is invalid. */
function toAuthUser(value: unknown): AuthUser | null {
  if (!isRecord(value)) {
    return null;
  }
  const { id, username, firstName, lastName, email, image } = value;
  if (
    typeof id !== 'number' ||
    !Number.isInteger(id) ||
    !isNonEmptyString(username) ||
    typeof firstName !== 'string' ||
    typeof lastName !== 'string' ||
    typeof email !== 'string' ||
    typeof image !== 'string'
  ) {
    return null;
  }
  return { id, username, firstName, lastName, email, image };
}

/** Runtime check of a parsed value. Returns a fresh Session with only known fields, or null. */
function toSession(value: unknown): Session | null {
  if (!isRecord(value)) {
    return null;
  }
  const { accessToken, refreshToken } = value;
  const user = toAuthUser(value.user);
  if (!isNonEmptyString(accessToken) || !isNonEmptyString(refreshToken) || !user) {
    return null;
  }
  return { accessToken, refreshToken, user };
}

/**
 * Saves the session to SecureStore. Only the known fields are written (extra properties such as a
 * password that reached this function at runtime are dropped). Rejects if the value can't be stored.
 */
export async function saveSession(session: Session): Promise<void> {
  const { accessToken, refreshToken, user } = session;
  const minimal: Session = {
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
  await setSecureItem(SESSION_STORAGE_KEY, JSON.stringify(minimal));
}

/**
 * Loads and validates the stored session. Resolves `null` if there is none or it was corrupt
 * (corrupt entries are deleted). Rejects with `SecureStorageError` if SecureStore fails.
 */
export async function loadSession(): Promise<Session | null> {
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

  const session = toSession(parsed);
  if (!session) {
    // Corrupt or outdated data: remove it so it can't affect the next launch.
    await deleteSecureItem(SESSION_STORAGE_KEY);
    return null;
  }
  return session;
}

/** Removes the stored session. Rejects with `SecureStorageError` if it can't be deleted. */
export async function clearSession(): Promise<void> {
  await deleteSecureItem(SESSION_STORAGE_KEY);
}
