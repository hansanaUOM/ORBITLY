import {
  connectivityChanged,
  connectivityReducer,
  selectIsOnline,
  toIsOnline,
  type ConnectivityState,
} from '@/features/offline/connectivity-slice';
import { setupStore } from '@/store';

describe('toIsOnline', () => {
  // Every combination of the two NetInfo signals (`undefined` = field absent).
  const values = [true, false, null] as const;

  it.each([
    [false, true],
    [false, false],
    [false, null],
    [false, undefined],
  ])('isConnected %p, isInternetReachable %p → offline', (isConnected, isInternetReachable) => {
    expect(toIsOnline({ isConnected, isInternetReachable })).toBe(false);
  });

  it.each([
    [true, false],
    [null, false],
  ])('isConnected %p, isInternetReachable %p → offline', (isConnected, isInternetReachable) => {
    expect(toIsOnline({ isConnected, isInternetReachable })).toBe(false);
  });

  it('connected and internet reachable → online', () => {
    expect(toIsOnline({ isConnected: true, isInternetReachable: true })).toBe(true);
  });

  it.each([
    [true, null],
    [null, true],
    [null, null],
    [true, undefined],
    [null, undefined],
  ])('isConnected %p, isInternetReachable %p → unknown', (isConnected, isInternetReachable) => {
    expect(toIsOnline({ isConnected, isInternetReachable })).toBeNull();
  });

  it('a connected network alone (e.g. Wi-Fi without internet) is never online', () => {
    for (const reachable of [false, null, undefined]) {
      expect(toIsOnline({ isConnected: true, isInternetReachable: reachable })).not.toBe(true);
    }
  });

  it('follows the full decision table', () => {
    for (const isConnected of values) {
      for (const isInternetReachable of values) {
        const expected =
          isConnected === false || isInternetReachable === false
            ? false
            : isConnected === true && isInternetReachable === true
              ? true
              : null;
        expect(toIsOnline({ isConnected, isInternetReachable })).toBe(expected);
      }
    }
  });
});

describe('connectivity slice', () => {
  it('starts unknown', () => {
    expect(connectivityReducer(undefined, { type: 'unknown' })).toEqual({ isOnline: null });
  });

  it.each([true, false, null])('connectivityChanged(%p) sets isOnline', (value) => {
    const from: ConnectivityState[] = [{ isOnline: null }, { isOnline: true }, { isOnline: false }];
    for (const state of from) {
      expect(connectivityReducer(state, connectivityChanged(value))).toEqual({ isOnline: value });
    }
  });

  it('is part of the real store and read by selectIsOnline', () => {
    const store = setupStore();
    expect(store.getState().connectivity).toEqual({ isOnline: null });
    expect(selectIsOnline(store.getState())).toBeNull();

    store.dispatch(connectivityChanged(true));
    expect(selectIsOnline(store.getState())).toBe(true);
    store.dispatch(connectivityChanged(false));
    expect(selectIsOnline(store.getState())).toBe(false);
    store.dispatch(connectivityChanged(null));
    expect(selectIsOnline(store.getState())).toBeNull();
  });

  it('does not change other slices', () => {
    const store = setupStore();
    const { auth, favourites } = store.getState();
    store.dispatch(connectivityChanged(false));
    expect(store.getState().auth).toBe(auth);
    expect(store.getState().favourites).toBe(favourites);
  });
});
