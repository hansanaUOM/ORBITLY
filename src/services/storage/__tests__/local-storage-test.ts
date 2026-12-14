import AsyncStorage from '@react-native-async-storage/async-storage';

import { readJson, removeItem, writeJson } from '@/services/storage/local-storage';

// AsyncStorage is the official in-memory mock (test/jest-setup.ts).
const storage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;
const KEY = 'orbitly.test.v1.key';

type Settings = { theme: 'dark' | 'light'; count: number };
const parseSettings = (value: unknown): Settings | null =>
  typeof value === 'object' &&
  value !== null &&
  ((value as Settings).theme === 'dark' || (value as Settings).theme === 'light') &&
  typeof (value as Settings).count === 'number'
    ? { theme: (value as Settings).theme, count: (value as Settings).count }
    : null;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

describe('readJson', () => {
  it('reads and validates stored JSON', async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify({ theme: 'dark', count: 3 }));

    await expect(readJson(KEY, parseSettings)).resolves.toEqual({ status: 'found', value: { theme: 'dark', count: 3 } });
    expect(storage.getItem).toHaveBeenCalledWith(KEY);
  });

  it('reports a missing key as "missing"', async () => {
    await expect(readJson(KEY, parseSettings)).resolves.toEqual({ status: 'missing' });
  });

  it.each([
    ['text that is not JSON', '{"theme": "dark", '],
    ['JSON the parser rejects', JSON.stringify({ theme: 'neon', count: 1 })],
    ['a JSON array instead of an object', JSON.stringify([1, 2])],
  ])('reports %s as "invalid" without throwing', async (_name, raw) => {
    await AsyncStorage.setItem(KEY, raw);

    await expect(readJson(KEY, parseSettings)).resolves.toEqual({ status: 'invalid' });
  });

  it('reports an empty stored string as "invalid"', async () => {
    // Returned directly: the official mock reports a stored '' as missing, a real device returns ''.
    storage.getItem.mockResolvedValueOnce('');

    await expect(readJson(KEY, parseSettings)).resolves.toEqual({ status: 'invalid' });
  });

  it('reports a storage failure as "error" without throwing or exposing the exception', async () => {
    storage.getItem.mockRejectedValueOnce(new Error('Database or disk is full: /data/user/0/…'));

    await expect(readJson(KEY, parseSettings)).resolves.toEqual({ status: 'error' });
  });
});

describe('writeJson', () => {
  it('stores the value as JSON under the given key', async () => {
    await expect(writeJson(KEY, { theme: 'light', count: 1 })).resolves.toBe(true);

    expect(storage.setItem).toHaveBeenCalledWith(KEY, '{"theme":"light","count":1}');
    await expect(readJson(KEY, parseSettings)).resolves.toEqual({ status: 'found', value: { theme: 'light', count: 1 } });
  });

  it('resolves false (no throw) when storage fails', async () => {
    storage.setItem.mockRejectedValueOnce(new Error('QuotaExceededError'));

    await expect(writeJson(KEY, { theme: 'dark', count: 1 })).resolves.toBe(false);
  });

  it('resolves false (no throw) for a value that cannot be serialised, without touching storage', async () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;

    await expect(writeJson(KEY, cyclic)).resolves.toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
  });
});

describe('removeItem', () => {
  it('removes the given key only', async () => {
    await AsyncStorage.setItem(KEY, '1');
    await AsyncStorage.setItem('orbitly.other', '2');

    await expect(removeItem(KEY)).resolves.toBe(true);

    expect(storage.removeItem).toHaveBeenCalledWith(KEY);
    await expect(AsyncStorage.getItem(KEY)).resolves.toBeNull();
    await expect(AsyncStorage.getItem('orbitly.other')).resolves.toBe('2');
  });

  it('is fine for a missing key', async () => {
    await expect(removeItem('orbitly.never-written')).resolves.toBe(true);
  });

  it('resolves false (no throw) when storage fails', async () => {
    storage.removeItem.mockRejectedValueOnce(new Error('I/O error'));

    await expect(removeItem(KEY)).resolves.toBe(false);
  });
});
