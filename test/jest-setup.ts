/*
 * Global Jest setup (T27). Runs before every test file, after jest-expo's own setup files (Jest
 * concatenates preset and project `setupFiles`).
 *
 * AsyncStorage has no native module in Jest, so it is replaced everywhere by the package's official
 * in-memory mock (its documented Jest setup). Tests reset it with `AsyncStorage.clear()` and can
 * make individual calls fail with `mockRejectedValueOnce`.
 */
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
