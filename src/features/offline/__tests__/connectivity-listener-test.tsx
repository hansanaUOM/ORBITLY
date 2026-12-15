import NetInfo, { type NetInfoChangeHandler, type NetInfoState } from '@react-native-community/netinfo';
import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';

import {
  startConnectivityListener,
  useConnectivityMonitoring,
} from '@/features/offline/connectivity-listener';
import { selectIsOnline } from '@/features/offline/connectivity-slice';
import { setupStore, type AppStore } from '@/store';

// NetInfo is replaced by its official Jest mock (test/jest-setup.ts); here its `addEventListener` is
// backed by a small fake emitter so tests can deliver events like the native module does.
const addEventListener = jest.mocked(NetInfo.addEventListener);
let handlers: Set<NetInfoChangeHandler>;
let removeSpy: jest.Mock;

function netInfoState(
  isConnected: boolean | null,
  isInternetReachable: boolean | null
): NetInfoState {
  // Only the two fields Orbitly reads matter; the rest mirrors an "unknown" network state.
  return { type: 'unknown', isConnected, isInternetReachable, details: null } as unknown as NetInfoState;
}

function emit(isConnected: boolean | null, isInternetReachable: boolean | null) {
  for (const handler of [...handlers]) {
    handler(netInfoState(isConnected, isInternetReachable));
  }
}

beforeEach(() => {
  handlers = new Set();
  removeSpy = jest.fn();
  addEventListener.mockReset();
  addEventListener.mockImplementation((handler) => {
    handlers.add(handler);
    return () => {
      removeSpy();
      handlers.delete(handler);
    };
  });
});

describe('startConnectivityListener', () => {
  it('stays unknown until NetInfo reports, then dispatches the initial state', () => {
    const store = setupStore();
    const stop = startConnectivityListener(store.dispatch);

    expect(addEventListener).toHaveBeenCalledTimes(1);
    expect(selectIsOnline(store.getState())).toBeNull();

    emit(true, true); // NetInfo's first event after subscribing
    expect(selectIsOnline(store.getState())).toBe(true);
    stop();
  });

  it('maps every update through the decision table', () => {
    const store = setupStore();
    const stop = startConnectivityListener(store.dispatch);

    emit(false, null);
    expect(selectIsOnline(store.getState())).toBe(false);
    emit(true, null); // connected, reachability still being checked
    expect(selectIsOnline(store.getState())).toBeNull();
    emit(true, true);
    expect(selectIsOnline(store.getState())).toBe(true);
    emit(true, false); // Wi-Fi without internet
    expect(selectIsOnline(store.getState())).toBe(false);
    stop();
  });

  it('dispatches only the mapped value, never NetInfo objects', () => {
    const store = setupStore();
    const dispatch = jest.spyOn(store, 'dispatch');
    const stop = startConnectivityListener(store.dispatch);

    emit(true, true);
    expect(dispatch).toHaveBeenCalledWith({ type: 'connectivity/connectivityChanged', payload: true });
    expect(store.getState().connectivity).toEqual({ isOnline: true });
    stop();
  });

  it('stops dispatching after unsubscribe', () => {
    const store = setupStore();
    const stop = startConnectivityListener(store.dispatch);
    emit(false, false);

    stop();
    expect(removeSpy).toHaveBeenCalledTimes(1);
    expect(handlers.size).toBe(0);

    emit(true, true);
    expect(selectIsOnline(store.getState())).toBe(false);
  });

  it('ignores an initial event NetInfo delivers after unsubscribe', () => {
    // NetInfo sends the first state via a promise when it has none cached; removing the handler
    // does not cancel that delivery. Simulate it by keeping a reference to the handler.
    let pending: NetInfoChangeHandler | undefined;
    addEventListener.mockImplementationOnce((handler) => {
      pending = handler;
      return removeSpy;
    });
    const store = setupStore();
    const stop = startConnectivityListener(store.dispatch);
    stop();

    pending?.(netInfoState(false, false));
    expect(selectIsOnline(store.getState())).toBeNull();
  });

  it('cleanup is idempotent', () => {
    const store = setupStore();
    const stop = startConnectivityListener(store.dispatch);
    stop();
    stop();
    expect(removeSpy).toHaveBeenCalledTimes(1);
  });

  it('start → stop → start leaves exactly one subscription', () => {
    const store = setupStore();
    // Spy before starting: the listener keeps the `dispatch` function it was given.
    const dispatch = jest.spyOn(store, 'dispatch');
    startConnectivityListener(store.dispatch)();
    const stop = startConnectivityListener(store.dispatch);

    expect(handlers.size).toBe(1);
    emit(true, true);
    expect(dispatch).toHaveBeenCalledTimes(1);
    stop();
  });

  it('dispatches only to the store it was started with', () => {
    const first = setupStore();
    const second = setupStore();
    const stop = startConnectivityListener(first.dispatch);

    emit(false, false);
    expect(selectIsOnline(first.getState())).toBe(false);
    expect(selectIsOnline(second.getState())).toBeNull();
    stop();
  });
});

describe('useConnectivityMonitoring', () => {
  function wrapperFor(store: AppStore) {
    return function StoreProvider({ children }: { children: ReactNode }) {
      return <Provider store={store}>{children}</Provider>;
    };
  }

  it('subscribes once for the mounted lifetime and unsubscribes on unmount', async () => {
    const store = setupStore();
    const hook = await renderHook(() => useConnectivityMonitoring(), { wrapper: wrapperFor(store) });
    await hook.rerender({});
    await hook.rerender({});

    expect(addEventListener).toHaveBeenCalledTimes(1);
    expect(handlers.size).toBe(1);

    emit(false, null);
    expect(selectIsOnline(store.getState())).toBe(false);

    await hook.unmount();
    expect(handlers.size).toBe(0);
    emit(true, true);
    expect(selectIsOnline(store.getState())).toBe(false);
  });

  it('moves the subscription when the provided store is replaced', async () => {
    const first = setupStore();
    const second = setupStore();
    let current = first;
    const hook = await renderHook(() => useConnectivityMonitoring(), {
      wrapper: function SwitchingStoreProvider({ children }: { children: ReactNode }) {
        return <Provider store={current}>{children}</Provider>;
      },
    });

    current = second;
    await hook.rerender({});
    expect(handlers.size).toBe(1);

    emit(true, true);
    expect(selectIsOnline(second.getState())).toBe(true);
    expect(selectIsOnline(first.getState())).toBeNull();
    await hook.unmount();
  });
});
