import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, waitFor, within } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { apodVideoCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { normalizeApod, normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { selectFavourites, selectFavouritesHydrated } from '@/features/favourites/favourites-slice';
import { favouritesStorageKey } from '@/features/favourites/favourites-storage';
import { getLastUpdatedText } from '@/features/offline/components/last-updated-notice';
import { OFFLINE_BANNER_MESSAGE } from '@/features/offline/components/offline-banner';
import { REFRESH_FAILED_MESSAGE, getRefreshFailedTitle } from '@/features/offline/components/refresh-failed-notice';
import { connectivityChanged } from '@/features/offline/connectivity-slice';
import { feedCacheStorageKey, saveFeedCache, type FeedSource } from '@/features/offline/feed-cache';
import { feedCacheCleared, feedCacheHydrated, selectFeedCacheEntry } from '@/features/offline/feed-cache-slice';
import { baseApi } from '@/services/api/base-api';
import { store } from '@/store';
import { answerHomeRequests, isApodListUrl, isNewsListUrl, jsonResponse } from '@/test-utils/home-fetch';

/*
 * T36 end to end on the real routes, app store, listeners (T32 write-on-success, T35 reconnection
 * refresh, T27 favourites persistence) and AsyncStorage's official mock. Only `fetch` is a stand-in.
 *
 * Every scenario starts like a real offline session: saved news and APOD lists, saved favourites,
 * connectivity `false`, every request failing. Then the device comes back online, T35 refreshes
 * both sources, and the API answers per source (success, HTTP 503, network error, empty, invalid).
 *
 * The shared store hydrated its feed cache at import, so the saved lists are injected the way the
 * hydration listener delivers them (see home-cached-feed-flow-test.tsx); favourites hydrate from
 * AsyncStorage through the real listener when the user signs in.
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

const EMILY: AuthUser = {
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
const SAVED_NEWS = asItem(normalizeNewsArticle(newsArticlesPage.results[1])); // news-41422
const SAVED_APOD = asItem(normalizeApod(apodVideoCurrent));
// A favourite that is in no list: it exists only as its saved snapshot.
const FAVOURITE_ONLY: DiscoveryItem = { ...SAVED_NEWS, id: 'news-50001', sourceId: '50001', title: 'Favourite-only article' };
const LIVE_NEWS_TITLE = 'What’s Happening in Space Policy December 13-19, 2026';
const LIVE_APOD_TITLE = 'Geminid Meteors over MAGIC Telescopes';
const SAVED_AT = Date.parse('2026-12-13T08:15:00.000Z');
const NEWS_LABEL = getLastUpdatedText('news', new Date(SAVED_AT).toISOString());
const APOD_LABEL = getLastUpdatedText('picture', new Date(SAVED_AT).toISOString());
const NEWS_NOTICE = `${getRefreshFailedTitle('the news')}. ${REFRESH_FAILED_MESSAGE}`;
const APOD_NOTICE = `${getRefreshFailedTitle('the picture of the day')}. ${REFRESH_FAILED_MESSAGE}`;

type Mode = 'live' | 'offline' | 'server-error' | 'empty' | 'invalid' | 'hold';
let fetchSpy: jest.SpiedFunction<typeof fetch>;
let held: (() => void)[] = [];
const requestedUrls = () => fetchSpy.mock.calls.map(([input]) => (input as Request).url);

/** Answers Home's list requests per source; anything else fails like a network error. */
function serve(modes: Record<FeedSource, Mode>) {
  fetchSpy.mockImplementation(async (input) => {
    const { url } = input as Request;
    const source = isNewsListUrl(url) ? 'news' : isApodListUrl(url) ? 'apod' : null;
    const mode = source ? modes[source] : 'offline';
    switch (mode) {
      case 'live':
        return answerHomeRequests(input);
      case 'offline':
        throw new TypeError('Network request failed');
      case 'server-error':
        return jsonResponse({ detail: 'Service Unavailable' }, 503);
      case 'empty':
        return source === 'news' ? jsonResponse({ ...newsArticlesPage, count: 0, results: [] }) : jsonResponse([]);
      case 'invalid':
        // A 200 whose entries are all unusable: an `invalid-response` failure, never a success.
        return source === 'news'
          ? jsonResponse({ ...newsArticlesPage, results: [{ id: 'x', headline: 'no title' }] })
          : jsonResponse([{ unexpected: true }]);
      case 'hold':
        return new Promise<Response>((resolve) => held.push(() => resolve(answerHomeRequests(input))));
    }
  });
}

/** What storage and the store hold for the feed cache and favourites, to compare before/after. */
async function snapshot() {
  const state = store.getState();
  return {
    storedNews: await AsyncStorage.getItem(feedCacheStorageKey('news')),
    storedApod: await AsyncStorage.getItem(feedCacheStorageKey('apod')),
    storedFavourites: await AsyncStorage.getItem(favouritesStorageKey(EMILY.id)),
    newsEntry: selectFeedCacheEntry(state, 'news'),
    apodEntry: selectFeedCacheEntry(state, 'apod'),
    favourites: selectFavourites(state),
  };
}

async function saved(source: FeedSource, item: DiscoveryItem) {
  const result = await saveFeedCache(source, [item], SAVED_AT);
  if (result.status !== 'saved') throw new Error('fixture not saved');
  store.dispatch(feedCacheHydrated({ source, status: 'loaded', entry: { items: result.record.items, savedAt: result.record.savedAt } }));
}

/** Lets pending requests, listeners and RTK's batched notification finish (fake timers). */
async function settle() {
  await act(async () => {
    await jest.runOnlyPendingTimersAsync();
  });
}

/** An offline session showing the saved lists, with two saved favourites, on Home. */
async function openHomeOffline() {
  await AsyncStorage.setItem(
    favouritesStorageKey(EMILY.id),
    JSON.stringify([
      { item: FAVOURITE_ONLY, savedAt: '2026-12-14T09:00:00.000Z' },
      { item: SAVED_NEWS, savedAt: '2026-12-14T08:00:00.000Z' },
    ])
  );
  await saved('news', SAVED_NEWS);
  await saved('apod', SAVED_APOD);
  serve({ news: 'offline', apod: 'offline' });
  store.dispatch(connectivityChanged(false));
  store.dispatch(signedIn(EMILY));
  await renderRouter('./src/app');
  await settle();
  await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));
  expect(await screen.findByText(SAVED_NEWS.title)).toBeOnTheScreen();
  jest.mocked(AsyncStorage.setItem).mockClear(); // from here on, only the app writes
}

/** The device comes back online; T35 refreshes both sources once. */
async function reconnect(modes: Record<FeedSource, Mode>) {
  serve(modes);
  fetchSpy.mockClear();
  await act(async () => {
    store.dispatch(connectivityChanged(true));
  });
  await settle();
}

const newsNotice = () => screen.queryByTestId('news-feed-refresh-failed');
const apodNotice = () => screen.queryByTestId('apod-highlight-refresh-failed');

beforeEach(async () => {
  await AsyncStorage.clear();
  store.dispatch(feedCacheCleared());
  held = [];
  fetchSpy = jest.spyOn(globalThis, 'fetch');
});

afterEach(async () => {
  held.forEach((release) => release());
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

describe('a failed refresh while saved content is shown', () => {
  it('news fails, APOD succeeds: saved news stays with a notice for the news only; cache and favourites untouched; the app stays usable', async () => {
    await openHomeOffline();
    const before = await snapshot();
    expect(before.favourites.map((item) => item.id)).toEqual([FAVOURITE_ONLY.id, SAVED_NEWS.id]);
    expect(newsNotice()).toBeNull(); // offline alone is not a refresh failure

    await reconnect({ news: 'server-error', apod: 'live' });

    // Exactly one refresh per source (T35), and no banner any more.
    expect(requestedUrls().filter(isNewsListUrl)).toHaveLength(1);
    expect(requestedUrls().filter(isApodListUrl)).toHaveLength(1);
    expect(screen.queryByRole('alert', { name: OFFLINE_BANNER_MESSAGE })).toBeNull();

    // News: the saved list, its label and the non-blocking notice; no error state.
    expect(screen.getByText(SAVED_NEWS.title)).toBeOnTheScreen();
    expect(screen.getByLabelText(NEWS_LABEL)).toBeOnTheScreen();
    expect(screen.getByRole('alert', { name: NEWS_NOTICE })).toBeOnTheScreen();
    expect(screen.queryByTestId('news-feed-error')).toBeNull();
    expect(screen.queryByTestId('news-feed-loading')).toBeNull();
    expect(screen.queryByText(/503|Service Unavailable/)).toBeNull(); // no raw error details

    // APOD: refreshed, live, no notice and no label.
    expect(await screen.findByText(LIVE_APOD_TITLE)).toBeOnTheScreen();
    expect(apodNotice()).toBeNull();
    expect(screen.queryByRole('alert', { name: APOD_NOTICE })).toBeNull();
    expect(screen.queryByTestId('apod-highlight-last-updated')).toBeNull();

    // Persistent and in-memory caches: news unchanged; APOD updated by T32 (a valid success).
    const after = await snapshot();
    expect(after.storedNews).toBe(before.storedNews);
    expect(after.newsEntry).toBe(before.newsEntry);
    expect(after.storedApod).not.toBe(before.storedApod);
    expect(after.apodEntry?.items[0].title).toBe(LIVE_APOD_TITLE);
    // Favourites: same snapshots, same order, storage untouched.
    expect(after.favourites).toEqual(before.favourites);
    expect(after.storedFavourites).toBe(before.storedFavourites);
    expect(jest.mocked(AsyncStorage.setItem).mock.calls.some(([key]) => key === favouritesStorageKey(EMILY.id))).toBe(false);

    // Still usable: a saved card opens its Details.
    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^News: ${SAVED_NEWS.title}`) }));
    expect(screen).toHavePathname(`/discovery/${SAVED_NEWS.id}`);
    expect(await screen.findByRole('header', { name: SAVED_NEWS.title })).toBeOnTheScreen();
  });

  it('favourites stay complete and openable after a failed refresh (Favourites tab → favourite-only Details)', async () => {
    await openHomeOffline();
    await reconnect({ news: 'offline', apod: 'offline' });

    await fireEvent.press(screen.getByRole('button', { name: /Favourites/ }));
    expect(screen).toHavePathname('/favourites');
    expect(await screen.findByTestId(`favourites-list-card-${FAVOURITE_ONLY.id}`)).toBeOnTheScreen();
    expect(screen.getByTestId(`favourites-list-card-${SAVED_NEWS.id}`)).toBeOnTheScreen();

    fetchSpy.mockClear();
    await fireEvent.press(screen.getByTestId(`favourites-list-card-${FAVOURITE_ONLY.id}`));
    expect(await screen.findByRole('header', { name: FAVOURITE_ONLY.title })).toBeOnTheScreen();
    expect(requestedUrls()).toEqual([]); // resolved from the saved snapshot (T34)
  });

  it('APOD fails, news succeeds: the saved picture stays with a notice for the APOD only', async () => {
    await openHomeOffline();
    const before = await snapshot();

    await reconnect({ news: 'live', apod: 'offline' });

    expect(await screen.findByText(LIVE_NEWS_TITLE)).toBeOnTheScreen();
    expect(newsNotice()).toBeNull();
    expect(screen.queryByTestId('news-feed-last-updated')).toBeNull();

    expect(screen.getByRole('button', { name: new RegExp(`^Astronomy Picture of the Day, video: ${SAVED_APOD.title}`) })).toBeOnTheScreen();
    expect(screen.getByLabelText(APOD_LABEL)).toBeOnTheScreen();
    expect(screen.getByRole('alert', { name: APOD_NOTICE })).toBeOnTheScreen();
    expect(screen.queryByTestId('apod-highlight-error')).toBeNull();

    const after = await snapshot();
    expect(after.storedApod).toBe(before.storedApod);
    expect(after.apodEntry).toBe(before.apodEntry);
    expect(after.newsEntry?.items[0].title).toBe(LIVE_NEWS_TITLE); // saved by T32
    expect(after.favourites).toEqual(before.favourites);
    expect(after.storedFavourites).toBe(before.storedFavourites);
  });

  it('both fail: both saved lists stay, each with its own notice; nothing is overwritten', async () => {
    await openHomeOffline();
    const before = await snapshot();

    await reconnect({ news: 'server-error', apod: 'server-error' });

    expect(screen.getByText(SAVED_NEWS.title)).toBeOnTheScreen();
    expect(screen.getByLabelText(NEWS_LABEL)).toBeOnTheScreen();
    expect(screen.getByLabelText(APOD_LABEL)).toBeOnTheScreen();
    expect(screen.getByRole('alert', { name: NEWS_NOTICE })).toBeOnTheScreen();
    expect(screen.getByRole('alert', { name: APOD_NOTICE })).toBeOnTheScreen();
    expect(screen.queryByTestId('news-feed-error')).toBeNull();
    expect(screen.queryByTestId('apod-highlight-error')).toBeNull();
    expect(await snapshot()).toEqual(before);
  });

  it('Retry on a notice refreshes only that source; a success removes the notice and saves the new list', async () => {
    await openHomeOffline();
    await reconnect({ news: 'server-error', apod: 'server-error' });
    expect(newsNotice()).not.toBeNull();
    const before = await snapshot();

    serve({ news: 'live', apod: 'server-error' });
    fetchSpy.mockClear();
    await fireEvent.press(within(screen.getByTestId('news-feed-refresh-failed')).getByRole('button', { name: 'Retry' }));
    await settle();

    expect(requestedUrls()).toHaveLength(1);
    expect(isNewsListUrl(requestedUrls()[0])).toBe(true);
    expect(await screen.findByText(LIVE_NEWS_TITLE)).toBeOnTheScreen();
    expect(newsNotice()).toBeNull();
    expect(screen.queryByTestId('news-feed-last-updated')).toBeNull();
    // The APOD is independent: its notice and saved picture remain.
    expect(screen.getByRole('alert', { name: APOD_NOTICE })).toBeOnTheScreen();
    const after = await snapshot();
    expect(after.storedNews).not.toBe(before.storedNews);
    expect(after.storedApod).toBe(before.storedApod);
  });

  it('a later successful refresh (pull-to-refresh) clears the notice', async () => {
    await openHomeOffline();
    await reconnect({ news: 'offline', apod: 'live' });
    expect(newsNotice()).not.toBeNull();

    serve({ news: 'live', apod: 'live' });
    const list = screen.getByTestId('news-feed');
    await act(async () => list.props.refreshControl.props.onRefresh());
    await settle();

    expect(await screen.findByText(LIVE_NEWS_TITLE)).toBeOnTheScreen();
    expect(newsNotice()).toBeNull();
  });

  it('an invalid response is a failed refresh: the saved lists stay and nothing is overwritten', async () => {
    await openHomeOffline();
    const before = await snapshot();

    await reconnect({ news: 'invalid', apod: 'invalid' });

    expect(screen.getByText(SAVED_NEWS.title)).toBeOnTheScreen();
    expect(screen.getByLabelText(APOD_LABEL)).toBeOnTheScreen();
    expect(screen.getByRole('alert', { name: NEWS_NOTICE })).toBeOnTheScreen();
    expect(screen.getByRole('alert', { name: APOD_NOTICE })).toBeOnTheScreen();
    expect(await snapshot()).toEqual(before);
  });

  it('an empty response keeps the saved lists (no notice, no empty state, nothing overwritten)', async () => {
    await openHomeOffline();
    const before = await snapshot();

    await reconnect({ news: 'empty', apod: 'empty' });

    expect(screen.getByText(SAVED_NEWS.title)).toBeOnTheScreen();
    expect(screen.getByLabelText(NEWS_LABEL)).toBeOnTheScreen();
    expect(screen.getByLabelText(APOD_LABEL)).toBeOnTheScreen();
    expect(screen.queryByTestId('news-feed-empty')).toBeNull();
    expect(screen.queryByTestId('apod-highlight-empty')).toBeNull();
    expect(newsNotice()).toBeNull(); // a valid empty answer is not a failure
    expect(apodNotice()).toBeNull();
    expect(await snapshot()).toEqual(before);
  });
});

describe('when the notice must not appear', () => {
  it('offline, or while connectivity is unknown, saved content shows without a notice (the banner explains it)', async () => {
    await openHomeOffline(); // every request has already failed while offline

    expect(screen.getAllByRole('alert', { name: OFFLINE_BANNER_MESSAGE }).length).toBeGreaterThan(0);
    expect(screen.getByLabelText(NEWS_LABEL)).toBeOnTheScreen();
    expect(newsNotice()).toBeNull();
    expect(apodNotice()).toBeNull();

    // Connected but internet not confirmed yet: the offline-period error is not shown as a failure.
    await act(async () => {
      store.dispatch(connectivityChanged(null));
    });
    await settle();
    expect(newsNotice()).toBeNull();
    expect(apodNotice()).toBeNull();
  });

  it('while the refresh is still running, the saved cards stay with no notice and no loading state', async () => {
    await openHomeOffline();

    await reconnect({ news: 'hold', apod: 'hold' });

    expect(requestedUrls().filter(isNewsListUrl)).toHaveLength(1);
    expect(screen.getByText(SAVED_NEWS.title)).toBeOnTheScreen();
    expect(screen.getByLabelText(APOD_LABEL)).toBeOnTheScreen();
    expect(newsNotice()).toBeNull();
    expect(apodNotice()).toBeNull();
    expect(screen.queryByTestId('news-feed-loading')).toBeNull();
    expect(screen.queryByTestId('apod-highlight-loading')).toBeNull();

    await act(async () => {
      held.splice(0).forEach((release) => release());
    });
    await settle();
    expect(await screen.findByText(LIVE_NEWS_TITLE)).toBeOnTheScreen();
    expect(newsNotice()).toBeNull();
  });
});

describe('no saved content: the existing error state, not the notice', () => {
  it('online with nothing saved, a failed load shows the full news error (Retry) and no notice', async () => {
    serve({ news: 'server-error', apod: 'live' });
    store.dispatch(connectivityChanged(true));
    store.dispatch(signedIn(EMILY));
    await renderRouter('./src/app');
    await settle();

    expect(await screen.findByTestId('news-feed-error')).toBeOnTheScreen();
    expect(newsNotice()).toBeNull();
    expect(await screen.findByText(LIVE_APOD_TITLE)).toBeOnTheScreen();
    expect(apodNotice()).toBeNull();
  });
});

describe('live content and a failed refresh', () => {
  it('a failed pull-to-refresh keeps the live cards and shows the news notice', async () => {
    serve({ news: 'live', apod: 'live' });
    store.dispatch(connectivityChanged(true));
    store.dispatch(signedIn(EMILY));
    await renderRouter('./src/app');
    await settle();
    expect(await screen.findByText(LIVE_NEWS_TITLE)).toBeOnTheScreen();
    expect(newsNotice()).toBeNull();

    serve({ news: 'server-error', apod: 'live' });
    const list = screen.getByTestId('news-feed');
    await act(async () => list.props.refreshControl.props.onRefresh());
    await settle();

    expect(screen.getByText(LIVE_NEWS_TITLE)).toBeOnTheScreen();
    expect(screen.getByRole('alert', { name: NEWS_NOTICE })).toBeOnTheScreen();
    expect(screen.queryByTestId('news-feed-error')).toBeNull();
    expect(apodNotice()).toBeNull();
  });
});
