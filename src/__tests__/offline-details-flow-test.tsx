import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { apodVideoCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { OFFLINE_NOT_FOUND_TITLE } from '@/features/discovery/components/discovery-item-view';
import { normalizeApod, normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { favouritesStorageKey } from '@/features/favourites/favourites-storage';
import { selectFavouritesHydrated } from '@/features/favourites/favourites-slice';
import { OFFLINE_BANNER_MESSAGE } from '@/features/offline/components/offline-banner';
import { connectivityChanged } from '@/features/offline/connectivity-slice';
import { saveFeedCache } from '@/features/offline/feed-cache';
import { feedCacheCleared, feedCacheHydrated } from '@/features/offline/feed-cache-slice';
import { baseApi } from '@/services/api/base-api';
import { store } from '@/store';

/*
 * T34 end to end on the real routes and app store, with the device offline (connectivity `false`)
 * and every request failing. Favourites hydrate from AsyncStorage through the real T27 listener.
 * The shared store's feed cache was hydrated at import, so a saved list is injected the way the
 * hydration listener delivers it (see home-cached-feed-flow-test.tsx).
 */
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  WebBrowserResultType: { OPENED: 'opened', CANCEL: 'cancel', DISMISS: 'dismiss', LOCKED: 'locked' },
}));

const asItem = (item: DiscoveryItem | null): DiscoveryItem => {
  if (!item) throw new Error('fixture did not normalise');
  return item;
};
const SAVED_NEWS = asItem(normalizeNewsArticle(newsArticlesPage.results[1])); // news-41422
const FAVOURITE_APOD = asItem(normalizeApod(apodVideoCurrent)); // apod-2026-12-06 (video)
const EMILY: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: '',
};

let fetchSpy: jest.SpiedFunction<typeof fetch>;
const requestedUrls = () => fetchSpy.mock.calls.map(([input]) => (input as Request).url);
const isDetailsRequest = (url: string) => /\/articles\/\d+\/$|apod-basic\/\d{6}$/.test(url);

async function signInOffline({ favourites = [] as DiscoveryItem[], savedNews = [] as DiscoveryItem[] } = {}) {
  await AsyncStorage.setItem(
    favouritesStorageKey(EMILY.id),
    JSON.stringify(favourites.map((item) => ({ item, savedAt: '2026-12-14T08:00:00.000Z' })))
  );
  if (savedNews.length > 0) {
    const result = await saveFeedCache('news', savedNews, Date.parse('2026-12-13T08:15:00.000Z'));
    if (result.status !== 'saved') throw new Error('fixture not saved');
    store.dispatch(feedCacheHydrated({ source: 'news', status: 'loaded', entry: { items: result.record.items, savedAt: result.record.savedAt } }));
  }
  store.dispatch(connectivityChanged(false));
  store.dispatch(signedIn(EMILY));
}

beforeEach(async () => {
  await AsyncStorage.clear();
  store.dispatch(feedCacheCleared());
  fetchSpy = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));
});

afterEach(async () => {
  await act(async () => {
    store.dispatch(baseApi.util.resetApiState());
    store.dispatch(signedOut());
    store.dispatch(connectivityChanged(null));
    store.dispatch(feedCacheCleared());
    await jest.runOnlyPendingTimersAsync(); // flush RTK's batched notification (CLAUDE.md §3.11)
  });
  jest.clearAllTimers();
  fetchSpy.mockRestore();
});

describe('offline Details', () => {
  it('a favourite that is in no feed opens from the Favourites tab with its full saved snapshot', async () => {
    await signInOffline({ favourites: [FAVOURITE_APOD] });
    await renderRouter('./src/app', { initialUrl: '/favourites' });
    await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));

    await fireEvent.press(await screen.findByTestId(`favourites-list-card-${FAVOURITE_APOD.id}`));

    expect(screen).toHavePathname(`/discovery/${FAVOURITE_APOD.id}`);
    expect(await screen.findByRole('header', { name: FAVOURITE_APOD.title })).toBeOnTheScreen();
    expect(screen.getByText(`Credit: ${FAVOURITE_APOD.credit}`, { exact: false })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Open on NASA' })).toBeOnTheScreen();
    // A video keeps its still frame as the picture, from the disk-cached image component.
    const image = screen.getByTestId('discovery-details-image');
    expect(image.props.source[0].uri).toBe(FAVOURITE_APOD.imageUrl);
    expect(image).toHaveProp('cachePolicy', 'memory-disk');
    expect(screen.getByRole('button', { name: `Remove "${FAVOURITE_APOD.title}" from favourites` })).toBeOnTheScreen();
    expect(screen.getAllByRole('alert', { name: OFFLINE_BANNER_MESSAGE }).length).toBeGreaterThan(0);

    expect(requestedUrls().filter(isDetailsRequest)).toEqual([]); // no request for the item
    expect(screen.queryByText(OFFLINE_NOT_FOUND_TITLE)).toBeNull();
  });

  it('a saved Home card opens its full Details offline without a request', async () => {
    await signInOffline({ savedNews: [SAVED_NEWS] });
    await renderRouter('./src/app');
    await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));

    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^News: ${SAVED_NEWS.title}`) }));

    expect(screen).toHavePathname(`/discovery/${SAVED_NEWS.id}`);
    expect(await screen.findByRole('header', { name: SAVED_NEWS.title })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Read full article' })).toBeOnTheScreen();
    expect(requestedUrls().filter(isDetailsRequest)).toEqual([]);
  });

  it('an item stored nowhere on the device says "Not available offline", with Go back, at once', async () => {
    await signInOffline();
    await renderRouter('./src/app', { initialUrl: '/discovery/news-99999' });
    await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));

    expect(await screen.findByText(OFFLINE_NOT_FOUND_TITLE)).toBeOnTheScreen();
    expect(screen.getByText("This item isn't saved on this device. Connect to the internet to load it.")).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Go back' })).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't load this item")).toBeNull();
    expect(requestedUrls().filter(isDetailsRequest)).toEqual([]);
  });

  it('a malformed link is still "Content not found", not an offline message', async () => {
    await signInOffline();
    await renderRouter('./src/app', { initialUrl: '/discovery/not-an-id' });

    expect(await screen.findByText('Content not found')).toBeOnTheScreen();
    expect(screen.queryByText(OFFLINE_NOT_FOUND_TITLE)).toBeNull();
  });
});
