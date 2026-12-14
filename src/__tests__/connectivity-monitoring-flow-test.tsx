import NetInfo, { type NetInfoChangeHandler, type NetInfoState } from '@react-native-community/netinfo';
import { act } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { renderRouter, screen } from 'expo-router/testing-library';

import { selectAuthStatus, signedOut } from '@/features/auth/auth-slice';
import { restoreSession } from '@/features/auth/session-restore';
import { connectivityChanged, selectIsOnline } from '@/features/offline/connectivity-slice';
import { store } from '@/store';
import { resetSecureStoreMock, type SecureStoreMock } from '@/test-utils/secure-store-mock';

// Connectivity monitoring started by the real root layout (T30). No saved session, so the app lands
// on Login without any network request.
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
const secureStore = SecureStore as unknown as SecureStoreMock;
const addEventListener = jest.mocked(NetInfo.addEventListener);
let handlers: Set<NetInfoChangeHandler>;

const emit = (isConnected: boolean | null, isInternetReachable: boolean | null) => {
  const state = { type: 'unknown', isConnected, isInternetReachable, details: null } as unknown as NetInfoState;
  for (const handler of [...handlers]) handler(state);
};

beforeEach(() => {
  resetSecureStoreMock(secureStore);
  store.dispatch(restoreSession.pending('test-launch', undefined));
  store.dispatch(connectivityChanged(null));
  handlers = new Set();
  addEventListener.mockReset();
  addEventListener.mockImplementation((handler) => {
    handlers.add(handler);
    return () => handlers.delete(handler);
  });
});

afterEach(async () => {
  await act(async () => {
    store.dispatch(signedOut());
    store.dispatch(connectivityChanged(null));
    await jest.runOnlyPendingTimersAsync();
  });
  jest.clearAllTimers(); // renderRouter uses fake timers
});

describe('connectivity monitoring at the root layout', () => {
  it('subscribes once at launch, stays unknown until NetInfo reports, and leaves auth alone', async () => {
    await renderRouter('./src/app');
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeOnTheScreen();

    // One subscription even though the root re-rendered while the session was restored.
    expect(addEventListener).toHaveBeenCalledTimes(1);
    expect(handlers.size).toBe(1);
    expect(selectIsOnline(store.getState())).toBeNull();

    await act(async () => emit(false, false));
    expect(selectIsOnline(store.getState())).toBe(false);
    expect(selectAuthStatus(store.getState())).toBe('signedOut');
    expect(screen).toHavePathname('/login');

    await act(async () => emit(true, true));
    expect(selectIsOnline(store.getState())).toBe(true);
  });

  it('unsubscribes when the root unmounts', async () => {
    const router = await renderRouter('./src/app');
    await screen.findByRole('button', { name: 'Sign in' });
    expect(handlers.size).toBe(1);

    await act(async () => router.unmount());
    expect(handlers.size).toBe(0);
  });
});
