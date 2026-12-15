import AsyncStorage from '@react-native-async-storage/async-storage';

/*
 * AsyncStorage test helpers (not a test file). The store reads several keys on its own (favourites
 * for the signed-in user, and since T33 both feed-cache records at creation), so "the next
 * getItem call" is ambiguous: always stub reads by key.
 */

const storage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

/**
 * Makes the next read of `key` (only that key, only once) resolve or reject with `read()`. Other
 * keys and later reads use the current implementation (the official in-memory mock).
 */
export function interceptNextRead(key: string, read: () => Promise<string | null>): void {
  const previous = storage.getItem.getMockImplementation();
  let used = false;
  storage.getItem.mockImplementation((requested, ...rest) => {
    if (!used && requested === key) {
      used = true;
      return read();
    }
    return previous ? previous(requested, ...rest) : Promise.resolve(null);
  });
}
