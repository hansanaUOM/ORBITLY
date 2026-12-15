import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AuthUser } from '@/features/auth/types';
import { apodImageCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { apodApi } from '@/features/discovery/api/apod-api';
import { newsApi } from '@/features/discovery/api/news-api';
import { APOD_HIGHLIGHT_DAYS, NEWS_FEED_LIMIT, selectDiscoveryFeed } from '@/features/discovery/hooks/use-discovery-feed';
import { normalizeNewsArticle } from '@/features/discovery/normalizers';
import { connectivityChanged } from '@/features/offline/connectivity-slice';
import { feedCacheStorageKey, saveFeedCache } from '@/features/offline/feed-cache';
import { selectFeedCacheEntry } from '@/features/offline/feed-cache-slice';
import { baseApi } from '@/services/api/base-api';
import { setupStore, type AppStore, type PreloadedState } from '@/store';
import { apodDateFromUrl, isApodListUrl, isNewsListUrl, jsonResponse } from '@/test-utils/home-fetch';

/*
 * T35 on real stores and the real endpoints; only `fetch` (and AsyncStorage's official mock) are
 * stand-ins. Every scenario counts the actual list requests per source.
 */
const EMILY: AuthUser = { id: 1, username: 'emilys', firstName: 'Emily', lastName: 'Johnson', email: 'e@x.com', image: '' };
const NEWS_ARGS = { limit: NEWS_FEED_LIMIT };
const APOD_ARGS = { days: APOD_HIGHLIGHT_DAYS };

type Mode = 'live' | 'offline' | 'hold';
let mode: Record<'news' | 'apod', Mode>;
let held: (() => void)[];
let fetchSpy: jest.SpiedFunction<typeof fetch>;
const stores: AppStore[] = [];

const urls = () => fetchSpy.mock.calls.map(([input]) => (input as Request).url);
const newsRequests = () => urls().filter(isNewsListUrl).length;
const apodRequests = () => urls().filter(isApodListUrl).length;

function respond(url: string): Promise<Response> {
  const source = isNewsListUrl(url) ? 'news' : isApodListUrl(url) ? 'apod' : null;
  if (!source) return Promise.reject(new TypeError('Network request failed'));
  const answer = () =>
    source === 'news' ? jsonResponse(newsArticlesPage) : jsonResponse([{ ...apodImageCurrent, date: apodDateFromUrl(url) }]);
  switch (mode[source]) {
    case 'live':
      return Promise.resolve(answer());
    case 'offline':
      return Promise.reject(new TypeError('Network request failed'));
    case 'hold':
      return new Promise((resolve) => held.push(() => resolve(answer())));
  }
}

function newStore(preloaded: PreloadedState = { auth: { status: 'signedIn', user: EMILY } }) {
  const store = setupStore(preloaded);
  stores.push(store);
  return store;
}

/** Lets requests, the T32 listener and storage finish. */
async function settle() {
  for (let i = 0; i < 10; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

async function connectivity(store: AppStore, ...values: (boolean | null)[]) {
  for (const value of values) store.dispatch(connectivityChanged(value));
  await settle();
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  mode = { news: 'live', apod: 'live' };
  held = [];
  fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation((input) => respond((input as Request).url));
});

afterEach(async () => {
  held.forEach((release) => release());
  await settle();
  stores.splice(0).forEach((store) => store.dispatch(baseApi.util.resetApiState()));
  await new Promise((resolve) => setTimeout(resolve, 0));
  fetchSpy.mockRestore();
});

describe('what counts as a reconnection', () => {
  it('the first report at launch (null → true) does not refresh', async () => {
    const store = newStore();
    await connectivity(store, true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('a store that starts online does not refresh, also on repeated online notifications', async () => {
    const store = newStore({ auth: { status: 'signedIn', user: EMILY }, connectivity: { isOnline: true } });
    await connectivity(store, true, true, true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('going offline (true → false), and staying offline, does not refresh', async () => {
    const store = newStore();
    await connectivity(store, true, false, false, null, false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('unknown alone never refreshes (null, true → null → true)', async () => {
    const store = newStore();
    await connectivity(store, null, null, true, null, true, null);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('false → true refreshes the news and the APOD exactly once each', async () => {
    const store = newStore();
    await connectivity(store, true, false, true);
    expect(newsRequests()).toBe(1);
    expect(apodRequests()).toBe(1);
    expect(urls()).toHaveLength(2); // nothing else (no Details request)
  });

  it('starting offline (preloaded false) and coming online is a reconnection', async () => {
    const store = newStore({ auth: { status: 'signedIn', user: EMILY }, connectivity: { isOnline: false } });
    await connectivity(store, true);
    expect([newsRequests(), apodRequests()]).toEqual([1, 1]);
  });

  it('false → null → true (connected, then internet confirmed) is one reconnection, refreshed once', async () => {
    const store = newStore();
    await connectivity(store, false, null, true);
    expect([newsRequests(), apodRequests()]).toEqual([1, 1]);
  });

  it('repeated notifications after the reconnection add no requests', async () => {
    const store = newStore();
    await connectivity(store, false, true, true, null, true, true);
    expect([newsRequests(), apodRequests()]).toEqual([1, 1]);
  });

  it('duplicate notifications while the refresh is still in flight join it (one request each)', async () => {
    mode = { news: 'hold', apod: 'hold' };
    const store = newStore();
    await connectivity(store, false, true);
    await connectivity(store, false, true); // a flap before the first refresh answered
    expect([newsRequests(), apodRequests()]).toEqual([1, 1]);
  });

  it('each later genuine reconnection refreshes once again', async () => {
    const store = newStore();
    await connectivity(store, false, true);
    await connectivity(store, true, false, false, true);
    expect([newsRequests(), apodRequests()]).toEqual([2, 2]);
  });

  it('does nothing while signed out (Home is not shown)', async () => {
    const store = newStore({});
    await connectivity(store, false, true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('each store tracks its own connectivity', async () => {
    const first = newStore();
    const second = newStore();
    await connectivity(first, false);
    await connectivity(second, true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('the refresh', () => {
  it('several subscribers of the same lists still cause one request per source', async () => {
    const store = newStore();
    const subscriptions = [
      store.dispatch(newsApi.endpoints.getNewsArticles.initiate(NEWS_ARGS)),
      store.dispatch(newsApi.endpoints.getNewsArticles.initiate(NEWS_ARGS)),
      store.dispatch(apodApi.endpoints.getRecentApod.initiate(APOD_ARGS)),
      store.dispatch(apodApi.endpoints.getRecentApod.initiate(APOD_ARGS)),
    ];
    await settle();
    expect([newsRequests(), apodRequests()]).toEqual([1, 1]); // the initial loads

    await connectivity(store, true, false, true);
    expect([newsRequests(), apodRequests()]).toEqual([2, 2]);
    subscriptions.forEach((subscription) => subscription.unsubscribe());
  });

  it('refreshes the same cache entries Home reads, and adds no subscription', async () => {
    const store = newStore();
    await connectivity(store, false, true);

    const news = newsApi.endpoints.getNewsArticles.select(NEWS_ARGS)(store.getState() as never);
    const apod = apodApi.endpoints.getRecentApod.select(APOD_ARGS)(store.getState() as never);
    expect(news.status).toBe('fulfilled');
    expect(news.data?.map((item) => item.id)).toEqual(['news-41423', 'news-41422']);
    expect(apod.status).toBe('fulfilled');
    expect(Object.keys(store.getState().api.subscriptions)).toEqual([]);
  });

  it('a failing news refresh does not stop the APOD refresh (and vice versa)', async () => {
    const store = newStore();
    mode = { news: 'offline', apod: 'live' };
    await connectivity(store, false, true);
    expect([newsRequests(), apodRequests()]).toEqual([1, 1]);
    expect(selectFeedCacheEntry(store.getState(), 'apod')).not.toBeNull(); // APOD saved (T32)
    expect(selectFeedCacheEntry(store.getState(), 'news')).toBeNull();

    mode = { news: 'live', apod: 'offline' };
    await connectivity(store, false, true);
    expect([newsRequests(), apodRequests()]).toEqual([2, 2]);
    expect(selectFeedCacheEntry(store.getState(), 'news')).not.toBeNull();
  });

  it('keeps the shown list and the saved list until a valid response arrives', async () => {
    const store = newStore();
    const select = () => newsApi.endpoints.getNewsArticles.select(NEWS_ARGS)(store.getState() as never);
    const subscription = store.dispatch(newsApi.endpoints.getNewsArticles.initiate(NEWS_ARGS));
    await settle();
    const before = select().data;
    const savedBefore = await AsyncStorage.getItem(feedCacheStorageKey('news'));
    expect(before).toHaveLength(2);

    mode = { news: 'hold', apod: 'live' };
    await connectivity(store, true, false, true);
    expect(select().status).toBe('pending'); // the refresh is running…
    expect(select().data).toBe(before); // …while the current list stays
    // …and Home's selection keeps showing it (no loading state, no blank screen).
    const view = selectDiscoveryFeed({ data: select().data, isError: false, error: undefined }, null, 'loaded');
    expect(view).toMatchObject({ items: before, origin: 'live', isLoading: false });
    expect(await AsyncStorage.getItem(feedCacheStorageKey('news'))).toBe(savedBefore);
    subscription.unsubscribe();
  });

  it('a failed refresh leaves the saved list and the in-memory copy untouched', async () => {
    const SAVED = normalizeNewsArticle(newsArticlesPage.results[1]);
    if (!SAVED) throw new Error('fixture did not normalise');
    await saveFeedCache('news', [SAVED], Date.parse('2026-12-13T08:15:00.000Z'));
    const stored = await AsyncStorage.getItem(feedCacheStorageKey('news'));
    const store = newStore();
    await settle(); // launch hydration
    const entry = selectFeedCacheEntry(store.getState(), 'news');
    expect(entry?.items).toEqual([SAVED]);

    mode = { news: 'offline', apod: 'offline' };
    await connectivity(store, false, true);
    expect(newsRequests()).toBe(1);
    expect(selectFeedCacheEntry(store.getState(), 'news')).toBe(entry);
    expect(await AsyncStorage.getItem(feedCacheStorageKey('news'))).toBe(stored);
  });
});
