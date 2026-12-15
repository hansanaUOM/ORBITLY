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

/*
 * NetInfo (T30) has no native module in Jest either; the root layout subscribes on mount, so every
 * router test needs it. The package's official mock: `addEventListener` returns a no-op unsubscribe
 * and never emits, so connectivity stays `null` unless a test drives the listener itself.
 */
jest.mock('@react-native-community/netinfo', () =>
  jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock.js')
);
