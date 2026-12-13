import * as SecureStore from 'expo-secure-store';

/**
 * Thin wrapper over Expo SecureStore (iOS Keychain / Android Keystore-encrypted storage) — the only
 * place in Orbitly where secrets such as auth tokens may be stored.
 *
 * Native failures are re-thrown as `SecureStorageError` so callers can tell "nothing stored"
 * (`getItem` resolves `null`) apart from "storage unavailable" (rejects). Error messages contain
 * the operation and key only — never the stored value.
 *
 * Keys may only contain letters, digits, `.`, `-` and `_` (SecureStore rule).
 * SecureStore is not available on web; Orbitly targets Android and iOS only.
 */

export type SecureStorageOperation = 'get' | 'set' | 'delete';

export class SecureStorageError extends Error {
  readonly operation: SecureStorageOperation;
  readonly key: string;

  constructor(operation: SecureStorageOperation, key: string, cause: unknown) {
    super(`Secure storage ${operation} failed for key "${key}".`, { cause });
    this.name = 'SecureStorageError';
    this.operation = operation;
    this.key = key;
  }
}

/** Resolves the stored string, or `null` if there is no entry. Rejects with `SecureStorageError`. */
export async function getSecureItem(key: string): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(key);
  } catch (error) {
    throw new SecureStorageError('get', key, error);
  }
}

/** Stores a string value. Rejects with `SecureStorageError` if it cannot be stored. */
export async function setSecureItem(key: string, value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(key, value);
  } catch (error) {
    throw new SecureStorageError('set', key, error);
  }
}

/** Deletes an entry (no-op if it doesn't exist). Rejects with `SecureStorageError` on failure. */
export async function deleteSecureItem(key: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(key);
  } catch (error) {
    throw new SecureStorageError('delete', key, error);
  }
}
