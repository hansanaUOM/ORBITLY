import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { apodVideoCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { normalizeApod, normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { selectFavouritesHydrated, selectIsFavourite } from '@/features/favourites/favourites-slice';
import { getLastUpdatedText } from '@/features/offline/components/last-updated-notice';
import { OFFLINE_BANNER_MESSAGE } from '@/features/offline/components/offline-banner';
import { connectivityChanged } from '@/features/offline/connectivity-slice';
import { saveFeedCache, type FeedSource } from '@/features/offline/feed-cache';
import { feedCacheCleared, feedCacheHydrated } from '@/features/offline/feed-cache-slice';
import { baseApi } from '@/services/api/base-api';
import { store } from '@/store';
import { answerHomeRequests, isApodListUrl, isNewsListUrl, jsonResponse } from '@/test-utils/home-fetch';

/*
 * T33 on the real Home route and app store: each section shows its saved list when live data isn't
 * available, independently of the other.
 *
 * The app's shared store ran its launch hydration when this file imported it, before any test could
 * seed storage. So each test saves the list to AsyncStorage AND dispatches the result the hydration
 * listener would have produced (`feedCacheHydrated`). The storage → Redux step itself is covered on
 * fresh stores in `feed-cache-hydration-test.ts` and `home-cold-start-test.tsx`.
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

const user: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: '',
};

const asItem = (item: DiscoveryItem | null): DiscoveryItem => {
  if (!item) throw new Error('fixture did not normalise');
  return item;
};
// Saved lists differ from the live fixtures, so tests can tell which one is on screen.
const SAVED_NEWS = asItem(normalizeNewsArticle(newsArticlesPage.results[1]));
const SAVED_APOD = asItem(normalizeApod(apodVideoCurrent));
const LIVE_NEWS_TITLE = 'What’s Happening in Space Policy December 13-19, 2026';
const LIVE_APOD_TITLE = 'Geminid Meteors over MAGIC Telescopes';
const SAVED_AT = Date.parse('2026-12-13T08:15:00.000Z');
const NEWS_LABEL = getLastUpdatedText('news', new Date(SAVED_AT).toISOString());
const APOD_LABEL = getLastUpdatedText('picture', new Date(SAVED_AT).toISOString());

let fetchSpy: jest.SpiedFunction<typeof fetch>;
const requestedUrls = () => fetchSpy.mock.calls.map(([input]) => (input as Request).url);

/** Answers Home's requests per source: live fixtures, a failure, or an empty list. */
function serve({ news, apod }: Record<FeedSource, 'live' | 'offline' | 'empty'>) {
  fetchSpy.mockImplementation(async (input) => {
    const { url } = input as Request;
    const mode = isNewsListUrl(url) ? news : isApodListUrl(url) ? apod : 'offline';
    if (mode === 'offline') throw new TypeError('Network request failed');
    if (mode === 'empty') return isNewsListUrl(url) ? jsonResponse({ ...newsArticlesPage, count: 0, results: [] }) : jsonResponse([]);
    return answerHomeRequests(input);
  });
}

/** A list saved by an earlier session, as launch hydration delivers it. */
async function saved(source: FeedSource, item: DiscoveryItem) {
  const result = await saveFeedCache(source, [item], SAVED_AT);
  if (result.status !== 'saved') throw new Error('fixture not saved');
  store.dispatch(feedCacheHydrated({ source, status: 'loaded', entry: { items: result.record.items, savedAt: result.record.savedAt } }));
}

async function openHome() {
  store.dispatch(signedIn(user));
  return renderRouter('./src/app');
}

/** Lets pending requests, listeners and RTK's batched notification finish (fake timers). */
async function settle() {
  await act(async () => {
    await jest.runOnlyPendingTimersAsync();
  });
}

beforeEach(async () => {
  await AsyncStorage.clear();
  store.dispatch(feedCacheCleared());
  fetchSpy = jest.spyOn(globalThis, 'fetch');
  serve({ news: 'live', apod: 'live' });
});

afterEach(async () => {
  await act(async () => {
    store.dispatch(baseApi.util.resetApiState());
    store.dispatch(signedOut());
    store.dispatch(feedCacheCleared());
    store.dispatch(connectivityChanged(null)); // T35 test
    await jest.runOnlyPendingTimersAsync(); // flush RTK's batched notification (CLAUDE.md §3.11)
  });
  jest.clearAllTimers();
  fetchSpy.mockRestore();
});

describe('Home with saved lists', () => {
  it('offline: shows both saved lists with their "Last updated" labels, greeting first, no error states', async () => {
    await saved('news', SAVED_NEWS);
    await saved('apod', SAVED_APOD);
    serve({ news: 'offline', apod: 'offline' });
    await openHome();
    await settle();

    expect(await screen.findByText(SAVED_NEWS.title)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: new RegExp(`^Astronomy Picture of the Day, video: ${SAVED_APOD.title}`) })).toBeOnTheScreen();
    const headers = screen.getAllByRole('header').map((header) => header.props.children as string);
    expect(headers).toEqual(['Hello, Emily', 'Astronomy Picture of the Day', 'Space news']);

    expect(screen.getByLabelText(NEWS_LABEL)).toBeOnTheScreen();
    expect(screen.getByLabelText(APOD_LABEL)).toBeOnTheScreen();
    expect(NEWS_LABEL).toMatch(/^Saved news · Last updated \d{1,2} Dec 2026, \d{2}:\d{2}$/);
    expect(screen.queryByText(/2026-12-13T/)).toBeNull(); // never the raw ISO string
    expect(screen.queryByTestId('news-feed-error')).toBeNull();
    expect(screen.queryByTestId('apod-highlight-error')).toBeNull();
    expect(screen.queryByText(LIVE_NEWS_TITLE)).toBeNull();
  });

  it('live data replaces the saved list, and no "Last updated" label is shown', async () => {
    await saved('news', SAVED_NEWS);
    await saved('apod', SAVED_APOD);
    await openHome();
    await settle();

    expect(await screen.findByText(LIVE_NEWS_TITLE)).toBeOnTheScreen();
    expect(await screen.findByText(LIVE_APOD_TITLE)).toBeOnTheScreen();
    expect(screen.queryByTestId('news-feed-last-updated')).toBeNull();
    expect(screen.queryByTestId('apod-highlight-last-updated')).toBeNull();
    expect(screen.queryByText(SAVED_APOD.title)).toBeNull();
  });

  it('saved news with live APOD: only the news shows "Last updated"', async () => {
    await saved('news', SAVED_NEWS);
    await saved('apod', SAVED_APOD);
    serve({ news: 'offline', apod: 'live' });
    await openHome();
    await settle();

    expect(await screen.findByText(LIVE_APOD_TITLE)).toBeOnTheScreen();
    expect(screen.getByText(SAVED_NEWS.title)).toBeOnTheScreen();
    expect(screen.getByLabelText(NEWS_LABEL)).toBeOnTheScreen();
    expect(screen.queryByTestId('apod-highlight-last-updated')).toBeNull();
  });

  it('live news with saved APOD: only the APOD shows "Last updated"', async () => {
    await saved('apod', SAVED_APOD);
    serve({ news: 'live', apod: 'offline' });
    await openHome();
    await settle();

    expect(await screen.findByText(LIVE_NEWS_TITLE)).toBeOnTheScreen();
    expect(screen.getByLabelText(APOD_LABEL)).toBeOnTheScreen();
    expect(screen.queryByTestId('news-feed-last-updated')).toBeNull();
  });

  it('an empty live response keeps the saved list', async () => {
    await saved('news', SAVED_NEWS);
    await saved('apod', SAVED_APOD);
    serve({ news: 'empty', apod: 'empty' });
    await openHome();
    await settle();

    expect(await screen.findByText(SAVED_NEWS.title)).toBeOnTheScreen();
    expect(screen.getByLabelText(APOD_LABEL)).toBeOnTheScreen();
    expect(screen.queryByTestId('news-feed-empty')).toBeNull();
    expect(screen.queryByTestId('apod-highlight-empty')).toBeNull();
  });

  it('one source without a saved list still shows its error and Retry, beside the other’s saved list', async () => {
    await saved('apod', SAVED_APOD);
    serve({ news: 'offline', apod: 'offline' });
    await openHome();
    await settle();

    expect(await screen.findByTestId('news-feed-error')).toBeOnTheScreen();
    expect(screen.getByLabelText(APOD_LABEL)).toBeOnTheScreen();
    expect(screen.queryByTestId('apod-highlight-error')).toBeNull();

    // Retry refetches only the news; once it succeeds the APOD section is unchanged.
    serve({ news: 'live', apod: 'offline' });
    fetchSpy.mockClear();
    await fireEvent.press(within(screen.getByTestId('news-feed-error')).getByRole('button', { name: 'Retry' }));
    await settle();
    expect(await screen.findByText(LIVE_NEWS_TITLE)).toBeOnTheScreen();
    expect(requestedUrls().every(isNewsListUrl)).toBe(true);
    expect(requestedUrls()).toHaveLength(1);
    expect(screen.getByLabelText(APOD_LABEL)).toBeOnTheScreen();
  });

  it('pull-to-refresh on saved news refetches only the news and swaps in live data', async () => {
    await saved('news', SAVED_NEWS);
    await saved('apod', SAVED_APOD);
    serve({ news: 'offline', apod: 'offline' });
    await openHome();
    await settle();
    expect(await screen.findByText(SAVED_NEWS.title)).toBeOnTheScreen();

    serve({ news: 'live', apod: 'live' });
    fetchSpy.mockClear();
    const list = screen.getByTestId('news-feed');
    await act(async () => list.props.refreshControl.props.onRefresh());
    await settle();

    expect(await screen.findByText(LIVE_NEWS_TITLE)).toBeOnTheScreen();
    expect(requestedUrls()).toHaveLength(1);
    expect(isNewsListUrl(requestedUrls()[0])).toBe(true);
    expect(screen.queryByTestId('news-feed-last-updated')).toBeNull();
    expect(screen.getByLabelText(APOD_LABEL)).toBeOnTheScreen(); // APOD untouched
  });

  it('saved cards keep their favourite control and open Details by canonical ID', async () => {
    await saved('news', SAVED_NEWS);
    serve({ news: 'offline', apod: 'offline' });
    await openHome();
    await settle();
    await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));

    await fireEvent.press(await screen.findByRole('button', { name: `Add "${SAVED_NEWS.title}" to favourites` }));
    expect(selectIsFavourite(SAVED_NEWS.id)(store.getState())).toBe(true);
    expect(screen.getByRole('button', { name: `Remove "${SAVED_NEWS.title}" from favourites` })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^News: ${SAVED_NEWS.title}`) }));
    expect(screen).toHavePathname(`/discovery/${SAVED_NEWS.id}`);
  });
});

describe('reconnection (T35)', () => {
  it('coming back online hides the banner and refreshes both sections once, replacing the saved lists', async () => {
    await saved('news', SAVED_NEWS);
    await saved('apod', SAVED_APOD);
    serve({ news: 'offline', apod: 'offline' });
    store.dispatch(connectivityChanged(false));
    await openHome();
    await settle();
    expect(await screen.findByText(SAVED_NEWS.title)).toBeOnTheScreen();
    expect(screen.getByRole('alert', { name: OFFLINE_BANNER_MESSAGE })).toBeOnTheScreen();

    serve({ news: 'live', apod: 'live' });
    fetchSpy.mockClear();
    await act(async () => {
      store.dispatch(connectivityChanged(null)); // connected, internet not confirmed yet
      store.dispatch(connectivityChanged(true));
      store.dispatch(connectivityChanged(true)); // duplicate notification
    });
    await settle();

    expect(screen.queryByRole('alert', { name: OFFLINE_BANNER_MESSAGE })).toBeNull();
    expect(await screen.findByText(LIVE_NEWS_TITLE)).toBeOnTheScreen();
    expect(await screen.findByText(LIVE_APOD_TITLE)).toBeOnTheScreen();
    expect(screen.queryByTestId('news-feed-last-updated')).toBeNull();
    expect(screen.queryByTestId('apod-highlight-last-updated')).toBeNull();
    expect(requestedUrls().filter(isNewsListUrl)).toHaveLength(1);
    expect(requestedUrls().filter(isApodListUrl)).toHaveLength(1);
    expect(requestedUrls()).toHaveLength(2);
  });

  it('a refresh that fails again keeps the saved lists on screen', async () => {
    await saved('news', SAVED_NEWS);
    serve({ news: 'offline', apod: 'offline' });
    store.dispatch(connectivityChanged(false));
    await openHome();
    await settle();
    expect(await screen.findByText(SAVED_NEWS.title)).toBeOnTheScreen();

    fetchSpy.mockClear();
    await act(async () => {
      store.dispatch(connectivityChanged(true)); // e.g. the network is back but the API is down
    });
    await settle();

    expect(requestedUrls().filter(isNewsListUrl)).toHaveLength(1);
    expect(screen.getByText(SAVED_NEWS.title)).toBeOnTheScreen();
    expect(screen.getByLabelText(NEWS_LABEL)).toBeOnTheScreen();
    expect(screen.queryByTestId('news-feed-error')).toBeNull();
  });
});
