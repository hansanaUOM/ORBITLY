import AsyncStorage from '@react-native-async-storage/async-storage';

/*
 * Non-secret local persistence (T27): typed JSON in AsyncStorage. The only module that imports
 * AsyncStorage; features (favourites, later the feed cache) build on these helpers.
 *
 * NEVER store tokens, passwords or other secrets here: AsyncStorage is unencrypted. Secrets go
 * through `secure-storage.ts` (Keychain/Keystore). CLAUDE.md §5.
 *
 * Nothing here throws or logs. Results are plain values, so raw storage exceptions never reach
 * state or the UI.
 */

/**
 * - `found`: the key exists and its JSON passed `parse`.
 * - `missing`: the key doesn't exist.
 * - `invalid`: the stored text isn't JSON, or `parse` rejected it (corrupt/old data).
 * - `error`: storage itself failed (the stored value may still be fine; don't overwrite it blindly).
 */
export type LocalReadResult<T> =
  | { status: 'found'; value: T }
  | { status: 'missing' }
  | { status: 'invalid' }
  | { status: 'error' };

/**
 * Reads `key` and validates its JSON with `parse`, which returns the typed value or `null` when the
 * data is unusable. Stored data is untrusted: always validate it.
 */
export async function readJson<T>(key: string, parse: (value: unknown) => T | null): Promise<LocalReadResult<T>> {
  let raw: string | null;
  try {
    raw = await AsyncStorage.getItem(key);
  } catch {
    return { status: 'error' };
  }
  if (raw === null) {
    return { status: 'missing' };
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { status: 'invalid' };
  }
  const value = parse(json);
  return value === null ? { status: 'invalid' } : { status: 'found', value };
}

/** Stores `value` as JSON under `key`. Resolves `false` if storage failed (never throws). */
export async function writeJson(key: string, value: unknown): Promise<boolean> {
  let text: string;
  try {
    text = JSON.stringify(value);
  } catch {
    return false; // not serialisable (e.g. a cycle): a programming error, but never a crash
  }
  try {
    await AsyncStorage.setItem(key, text);
    return true;
  } catch {
    return false;
  }
}

/** Deletes `key` (a missing key is fine). Resolves `false` if storage failed (never throws). */
export async function removeItem(key: string): Promise<boolean> {
  try {
    await AsyncStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
