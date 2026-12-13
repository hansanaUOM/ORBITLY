/**
 * Test-only in-memory stand-in for `expo-secure-store` (Expo documents no official Jest mock).
 * Same async API: `getItemAsync` resolves `null` for a missing key. Each function is a `jest.fn`, so
 * tests can simulate native failures with `mockRejectedValueOnce`.
 *
 * Usage (jest.mock factories may not reference imports, so require the helper inside):
 *   jest.mock('expo-secure-store', () =>
 *     jest.requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
 *       .createSecureStoreMock()
 *   );
 *
 * Never imported by app code.
 */
export function createSecureStoreMock() {
  const entries = new Map<string, string>();
  return {
    __entries: entries,
    getItemAsync: jest.fn(async (key: string): Promise<string | null> => entries.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string): Promise<void> => {
      entries.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string): Promise<void> => {
      entries.delete(key);
    }),
  };
}

export type SecureStoreMock = ReturnType<typeof createSecureStoreMock>;

/** Clears stored entries and call history between tests. */
export function resetSecureStoreMock(mock: SecureStoreMock) {
  mock.__entries.clear();
  mock.getItemAsync.mockClear();
  mock.setItemAsync.mockClear();
  mock.deleteItemAsync.mockClear();
}
