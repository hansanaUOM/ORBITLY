import NetInfo from '@react-native-community/netinfo';
import { act, renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';

import { connectivityChanged } from '@/features/offline/connectivity-slice';
import { useIsOnline } from '@/features/offline/use-is-online';
import { setupStore, type AppStore } from '@/store';

function wrapperFor(store: AppStore) {
  return function StoreProvider({ children }: { children: ReactNode }) {
    return <Provider store={store}>{children}</Provider>;
  };
}

beforeEach(() => {
  jest.mocked(NetInfo.addEventListener).mockClear();
});

describe('useIsOnline', () => {
  it('returns null before any connectivity report', async () => {
    const { result } = await renderHook(() => useIsOnline(), { wrapper: wrapperFor(setupStore()) });
    expect(result.current).toBeNull();
  });

  it('follows Redux connectivity changes', async () => {
    const store = setupStore();
    const { result } = await renderHook(() => useIsOnline(), { wrapper: wrapperFor(store) });

    await act(async () => {
      store.dispatch(connectivityChanged(false));
    });
    expect(result.current).toBe(false);

    await act(async () => {
      store.dispatch(connectivityChanged(true));
    });
    expect(result.current).toBe(true);

    await act(async () => {
      store.dispatch(connectivityChanged(null));
    });
    expect(result.current).toBeNull();
  });

  it('reads preloaded state from the typed store', async () => {
    const store = setupStore({ connectivity: { isOnline: false } });
    const { result } = await renderHook(() => useIsOnline(), { wrapper: wrapperFor(store) });
    expect(result.current).toBe(false);
  });

  it('never subscribes to NetInfo itself', async () => {
    await renderHook(() => useIsOnline(), { wrapper: wrapperFor(setupStore()) });
    expect(NetInfo.addEventListener).not.toHaveBeenCalled();
  });
});
