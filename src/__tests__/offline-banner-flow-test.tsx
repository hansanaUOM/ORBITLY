import { act } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { OFFLINE_BANNER_MESSAGE } from '@/features/offline/components/offline-banner';
import { connectivityChanged } from '@/features/offline/connectivity-slice';
import { baseApi } from '@/services/api/base-api';
import { store } from '@/store';
import { answerHomeRequests, isApodListUrl, isNewsListUrl } from '@/test-utils/home-fetch';

// T31: the banner is part of the signed-in `(app)` layout, so every tab and stack screen shows it.
// Connectivity is driven through the real Redux slice (NetInfo's official mock never emits).
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  WebBrowserResultType: { OPENED: 'opened', CANCEL: 'cancel', DISMISS: 'dismiss', LOCKED: 'locked' },
}));

const EMILY: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: '',
};

let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  // Home's two requests are answered; anything else (Details) fails like a missing network.
  fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const { url } = input as Request;
    if (isNewsListUrl(url) || isApodListUrl(url)) return answerHomeRequests(input);
    throw new TypeError('Network request failed');
  });
});

afterEach(async () => {
  await act(async () => {
    store.dispatch(baseApi.util.resetApiState());
    store.dispatch(signedOut());
    store.dispatch(connectivityChanged(null));
    await jest.runOnlyPendingTimersAsync(); // flush RTK's batched notification (CLAUDE.md §3.11)
  });
  jest.clearAllTimers();
  fetchSpy.mockRestore();
});

/** Banners in the whole tree, including screens kept mounted under the active one. */
const banners = () => screen.queryAllByTestId('offline-banner', { includeHiddenElements: true });

describe('offline banner in the signed-in app', () => {
  it.each(['/', '/favourites', '/profile', '/discovery/news-41423'])(
    'is shown exactly once on %s while offline',
    async (initialUrl) => {
      store.dispatch(signedIn(EMILY));
      store.dispatch(connectivityChanged(false));
      await renderRouter('./src/app', { initialUrl });

      expect(screen).toHavePathname(initialUrl);
      expect(screen.getByRole('alert', { name: OFFLINE_BANNER_MESSAGE })).toBeOnTheScreen();
      expect(banners()).toHaveLength(1);
    }
  );

  it('appears and disappears with connectivity, without leaving the screen', async () => {
    store.dispatch(signedIn(EMILY));
    await renderRouter('./src/app', { initialUrl: '/profile' });
    expect(banners()).toHaveLength(0); // unknown

    await act(async () => {
      store.dispatch(connectivityChanged(true));
    });
    expect(banners()).toHaveLength(0);

    await act(async () => {
      store.dispatch(connectivityChanged(false));
    });
    expect(banners()).toHaveLength(1);
    expect(screen.getByText('Emily Johnson')).toBeOnTheScreen();

    await act(async () => {
      store.dispatch(connectivityChanged(true));
    });
    expect(banners()).toHaveLength(0);
    expect(screen).toHavePathname('/profile');
    expect(screen.getByText('Emily Johnson')).toBeOnTheScreen();
  });

  it('is not part of the signed-out auth screens', async () => {
    store.dispatch(signedOut());
    store.dispatch(connectivityChanged(false));
    await renderRouter('./src/app', { initialUrl: '/login' });

    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeOnTheScreen();
    expect(banners()).toHaveLength(0);
  });
});
