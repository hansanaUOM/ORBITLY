import AsyncStorage from '@react-native-async-storage/async-storage';

import { apodApi } from '@/features/discovery/api/apod-api';
import { newsApi } from '@/features/discovery/api/news-api';
import { apodImageCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { normalizeApod, normalizeNewsArticles } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { feedCacheStorageKey, saveFeedCache, type FeedSource } from '@/features/offline/feed-cache';
import { selectFeedCacheEntry } from '@/features/offline/feed-cache-slice';
import { baseApi } from '@/services/api/base-api';
import { setupStore, type AppStore } from '@/store';
import { apodDateFromUrl, isApodListUrl, isNewsListUrl, jsonResponse } from '@/test-utils/home-fetch';

// T32 end to end on real stores and the real endpoints: only `fetch` and AsyncStorage (official
// in-memory mock, test/jest-setup.ts) are stand-ins.
const storage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

const NEWS: DiscoveryItem[] = normalizeNewsArticles(newsArticlesPage.results);
const [FIRST_ARTICLE, SECOND_ARTICLE] = newsArticlesPage.results;
const newsPage = (results: unknown[]) => ({ ...newsArticlesPage, count: results.length, results });

type Responder = (url: string) => Response | Promise<Response>;
let respond: Responder;
let fetchSpy: jest.SpiedFunction<typeof fetch>;
const stores: AppStore[] = [];

/** Answers both list requests with the real fixtures (APOD dated inside the requested window). */
const answerLists: Responder = (url) => {
  if (isNewsListUrl(url)) return jsonResponse(newsArticlesPage);
  if (isApodListUrl(url)) return jsonResponse([{ ...apodImageCurrent, date: apodDateFromUrl(url) }]);
  throw new TypeError('Network request failed');
};
const apodItemFor = (date: string): DiscoveryItem => {
  const item = normalizeApod({ ...apodImageCurrent, date });
  if (!item) throw new Error('fixture did not normalise');
  return item;
};

function newStore() {
  const store = setupStore();
  stores.push(store);
  return store;
}

/** Lets queued storage work and listener dispatches finish (AsyncStorage mock is promise-based). */
async function settle() {
  for (let i = 0; i < 10; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

async function fetchNews(store: AppStore, limit = 20) {
  const request = store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit }, { forceRefetch: true }));
  const result = await request;
  request.unsubscribe();
  await settle();
  return result;
}

async function fetchApod(store: AppStore, days = 3) {
  const request = store.dispatch(apodApi.endpoints.getRecentApod.initiate({ days }, { forceRefetch: true }));
  const result = await request;
  request.unsubscribe();
  await settle();
  return result;
}

async function stored(source: FeedSource) {
  const raw = await AsyncStorage.getItem(feedCacheStorageKey(source));
  return raw === null ? null : (JSON.parse(raw) as { savedAt: string; items: DiscoveryItem[] });
}
const storedIds = async (source: FeedSource) => (await stored(source))?.items.map((item) => item.id) ?? null;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  respond = answerLists;
  fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => respond((input as Request).url));
});

afterEach(async () => {
  stores.splice(0).forEach((store) => store.dispatch(baseApi.util.resetApiState()));
  await new Promise((resolve) => setTimeout(resolve, 0)); // RTK's batched notification (CLAUDE.md §3.12)
  fetchSpy.mockRestore();
  jest.restoreAllMocks();
});

describe('feed cache persistence', () => {
  it('saves a fulfilled news list to storage and mirrors it in Redux', async () => {
    const store = newStore();
    const result = await fetchNews(store);
    expect(result.isSuccess).toBe(true);

    const saved = await stored('news');
    expect(saved?.items).toEqual(NEWS);
    expect(selectFeedCacheEntry(store.getState(), 'news')).toEqual({ items: NEWS, savedAt: saved?.savedAt });
    expect(await stored('apod')).toBeNull();
    expect(selectFeedCacheEntry(store.getState(), 'apod')).toBeNull();
  });

  it('saves a fulfilled APOD list without touching news', async () => {
    const store = newStore();
    const result = await fetchApod(store);
    expect(result.isSuccess).toBe(true);
    const date = result.data?.[0].sourceId ?? '';

    expect((await stored('apod'))?.items).toEqual([apodItemFor(date)]);
    expect(selectFeedCacheEntry(store.getState(), 'apod')?.items).toEqual([apodItemFor(date)]);
    expect(await stored('news')).toBeNull();
    expect(selectFeedCacheEntry(store.getState(), 'news')).toBeNull();
  });

  it('stores normalised DiscoveryItems, never the raw API DTOs', async () => {
    await fetchNews(newStore());
    const saved = await stored('news');
    expect(saved?.items[0]).toEqual(expect.objectContaining({ id: `news-${FIRST_ARTICLE.id}`, source: 'news' }));
    expect(saved?.items[0]).not.toHaveProperty('news_site');
    expect(saved?.items[0]).not.toHaveProperty('image_url');
  });

  it.each([
    ['a network error', () => Promise.reject(new TypeError('Network request failed'))],
    ['an HTTP 500', () => jsonResponse({ detail: 'down' }, 500)],
    ['an unusable body', () => jsonResponse({ results: [{ id: 'x' }], count: 1, next: null, previous: null })],
  ])('a news request failing with %s neither writes nor clears the saved list', async (_label, failure) => {
    const store = newStore();
    await fetchNews(store);
    const before = await stored('news');
    const beforeState = selectFeedCacheEntry(store.getState(), 'news');
    storage.setItem.mockClear();
    storage.removeItem.mockClear();

    respond = (url) => (isNewsListUrl(url) ? failure() : answerLists(url));
    const result = await fetchNews(store);
    expect(result.isError).toBe(true);

    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(await stored('news')).toEqual(before);
    expect(selectFeedCacheEntry(store.getState(), 'news')).toBe(beforeState);
  });

  it('a failed APOD request neither writes nor clears the saved APOD list', async () => {
    const store = newStore();
    await fetchApod(store);
    const before = await stored('apod');
    storage.setItem.mockClear();

    respond = (url) => (isApodListUrl(url) ? jsonResponse({ code: 'error' }, 503) : answerLists(url));
    expect((await fetchApod(store)).isError).toBe(true);

    expect(storage.setItem).not.toHaveBeenCalled();
    expect(await stored('apod')).toEqual(before);
    expect(selectFeedCacheEntry(store.getState(), 'apod')?.items).toEqual(before?.items);
  });

  it('keeps the previous list through a later failure and an empty response, then saves the next success', async () => {
    const store = newStore();
    respond = (url) => jsonResponse(newsPage([FIRST_ARTICLE, SECOND_ARTICLE]));
    await fetchNews(store);
    const first = await stored('news');
    expect(first?.items).toHaveLength(2);

    respond = () => Promise.reject(new TypeError('Network request failed'));
    expect((await fetchNews(store)).isError).toBe(true);
    expect(await stored('news')).toEqual(first);

    respond = () => jsonResponse(newsPage([]));
    const empty = await fetchNews(store);
    expect(empty.isSuccess).toBe(true);
    expect(empty.data).toEqual([]); // the UI shows its empty state; the cache is untouched
    expect(await stored('news')).toEqual(first);
    expect(selectFeedCacheEntry(store.getState(), 'news')?.items).toEqual(first?.items);

    respond = () => jsonResponse(newsPage([SECOND_ARTICLE]));
    await fetchNews(store);
    expect(await storedIds('news')).toEqual([`news-${SECOND_ARTICLE.id}`]);
    expect(selectFeedCacheEntry(store.getState(), 'news')?.items.map((item) => item.id)).toEqual([
      `news-${SECOND_ARTICLE.id}`,
    ]);
  });

  it('an empty APOD response does not replace the saved APOD list', async () => {
    const store = newStore();
    await fetchApod(store);
    const before = await stored('apod');

    respond = (url) => (isApodListUrl(url) ? jsonResponse([]) : answerLists(url));
    const empty = await fetchApod(store);
    expect(empty.data).toEqual([]);
    expect(await stored('apod')).toEqual(before);
  });

  it('fulfilled data that is not a valid list (e.g. written into the query cache) is never saved', async () => {
    const store = newStore();
    await fetchNews(store);
    const before = await stored('news');
    storage.setItem.mockClear();

    const apod = apodItemFor('2026-12-13');
    for (const data of [
      [{ id: 41423, title: 'raw DTO' }],
      [NEWS[0], apod], // an APOD item in the news list
      [NEWS[0], NEWS[0]],
    ]) {
      await store.dispatch(
        newsApi.util.upsertQueryData('getNewsArticles', { limit: 20 }, data as unknown as DiscoveryItem[])
      );
      await settle();
    }
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(await stored('news')).toEqual(before);
  });

  it('a valid list written into the query cache is saved like a fetched one (same fulfilled action)', async () => {
    const store = newStore();
    await store.dispatch(newsApi.util.upsertQueryData('getNewsArticles', { limit: 20 }, [NEWS[1]]));
    await settle();
    expect(await storedIds('news')).toEqual([NEWS[1].id]);
  });

  it('detail endpoints never write the feed cache', async () => {
    const store = newStore();
    respond = (url) =>
      url.includes('/articles/') && !isNewsListUrl(url)
        ? jsonResponse(FIRST_ARTICLE)
        : jsonResponse({ ...apodImageCurrent });

    const article = store.dispatch(newsApi.endpoints.getNewsArticle.initiate(String(FIRST_ARTICLE.id)));
    expect((await article).isSuccess).toBe(true);
    article.unsubscribe();
    const picture = store.dispatch(apodApi.endpoints.getApodByDate.initiate(apodImageCurrent.date));
    expect((await picture).isSuccess).toBe(true);
    picture.unsubscribe();
    await settle();

    expect(storage.setItem).not.toHaveBeenCalled();
    expect(selectFeedCacheEntry(store.getState(), 'news')).toBeNull();
    expect(selectFeedCacheEntry(store.getState(), 'apod')).toBeNull();
  });

  it('news and APOD stay independent: one failing does not affect the other', async () => {
    const store = newStore();
    await fetchNews(store);
    await fetchApod(store);
    const news = await stored('news');
    const apod = await stored('apod');

    respond = (url) => (isNewsListUrl(url) ? jsonResponse({}, 500) : answerLists(url));
    await fetchNews(store);
    await fetchApod(store); // succeeds: APOD saved again
    expect(await stored('news')).toEqual(news);
    expect((await stored('apod'))?.items).toEqual(apod?.items);
  });

  it('an older request that finishes after a newer one cannot overwrite the newer list', async () => {
    let clock = Date.parse('2026-12-14T10:00:00.000Z');
    jest.spyOn(Date, 'now').mockImplementation(() => (clock += 1000)); // distinct start times
    const pending = new Map<string, (response: Response) => void>();
    respond = (url) => new Promise((resolve) => pending.set(url.includes('limit=10') ? 'old' : 'new', resolve));
    const store = newStore();

    const older = store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 10 }));
    const newer = store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 20 }));
    await settle();
    expect([...pending.keys()].sort()).toEqual(['new', 'old']);

    pending.get('new')?.(jsonResponse(newsPage([SECOND_ARTICLE])));
    await newer;
    await settle();
    pending.get('old')?.(jsonResponse(newsPage([FIRST_ARTICLE])));
    expect((await older).isSuccess).toBe(true); // the query itself still succeeds
    await settle();

    expect(await storedIds('news')).toEqual([`news-${SECOND_ARTICLE.id}`]);
    expect(selectFeedCacheEntry(store.getState(), 'news')?.items.map((item) => item.id)).toEqual([
      `news-${SECOND_ARTICLE.id}`,
    ]);
    older.unsubscribe();
    newer.unsubscribe();
  });

  it('an older valid list still saves when the newer request failed or was empty', async () => {
    let clock = Date.parse('2026-12-14T10:00:00.000Z');
    jest.spyOn(Date, 'now').mockImplementation(() => (clock += 1000));
    const pending = new Map<string, (response: Response) => void>();
    respond = (url) => new Promise((resolve) => pending.set(url.includes('limit=10') ? 'old' : 'new', resolve));
    const store = newStore();

    const older = store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 10 }));
    const newer = store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 20 }));
    await settle();
    pending.get('new')?.(jsonResponse(newsPage([])));
    await newer;
    pending.get('old')?.(jsonResponse(newsPage([FIRST_ARTICLE])));
    await older;
    await settle();

    expect(await storedIds('news')).toEqual([`news-${FIRST_ARTICLE.id}`]);
    older.unsubscribe();
    newer.unsubscribe();
  });

  it('back-to-back successes are written in order; storage and Redux end with the newest list', async () => {
    const store = newStore();
    respond = (url) => jsonResponse(newsPage(url.includes('limit=10') ? [FIRST_ARTICLE] : [SECOND_ARTICLE]));
    const first = store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 10 }));
    await first;
    const second = store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 20 }));
    await second;
    await settle();

    expect(await storedIds('news')).toEqual([`news-${SECOND_ARTICLE.id}`]);
    expect(selectFeedCacheEntry(store.getState(), 'news')?.items.map((item) => item.id)).toEqual([
      `news-${SECOND_ARTICLE.id}`,
    ]);
    first.unsubscribe();
    second.unsubscribe();
  });

  it('lists that arrive while a write is still running collapse: only the newest is written next', async () => {
    let clock = Date.parse('2026-12-14T10:00:00.000Z');
    jest.spyOn(Date, 'now').mockImplementation(() => (clock += 1000)); // distinct start times
    const newsKey = feedCacheStorageKey('news');
    const realSetItem = storage.setItem.getMockImplementation();
    if (!realSetItem) throw new Error('AsyncStorage mock has no setItem implementation');
    let release: () => void = () => undefined;
    storage.setItem.mockImplementationOnce(
      (key, value) =>
        new Promise<void>((resolve) => {
          release = () => resolve(realSetItem(key, value));
        })
    );
    const byLimit: Record<string, unknown[]> = {
      'limit=10': [FIRST_ARTICLE],
      'limit=20': [SECOND_ARTICLE],
      'limit=30': [FIRST_ARTICLE, SECOND_ARTICLE],
    };
    respond = (url) => jsonResponse(newsPage(Object.entries(byLimit).find(([param]) => url.includes(param))?.[1] ?? []));
    const store = newStore();

    try {
      await fetchNews(store, 10); // its write hangs
      await fetchNews(store, 20); // queued, then superseded
      await fetchNews(store, 30); // queued, newest
      expect(storage.setItem.mock.calls.filter(([key]) => key === newsKey)).toHaveLength(1);

      release();
      await settle();

      const newsWrites = storage.setItem.mock.calls.filter(([key]) => key === newsKey);
      expect(newsWrites).toHaveLength(2); // the hung one and the newest; the middle list is skipped
      const both = [`news-${FIRST_ARTICLE.id}`, `news-${SECOND_ARTICLE.id}`];
      expect(await storedIds('news')).toEqual(both);
      expect(selectFeedCacheEntry(store.getState(), 'news')?.items.map((item) => item.id)).toEqual(both);
    } finally {
      storage.setItem.mockImplementation(realSetItem);
    }
  });

  it('a failed storage write leaves Redux and the previous stored list unchanged', async () => {
    const store = newStore();
    await fetchNews(store);
    const before = await stored('news');
    const beforeState = selectFeedCacheEntry(store.getState(), 'news');

    storage.setItem.mockRejectedValueOnce(new Error('disk full'));
    respond = () => jsonResponse(newsPage([SECOND_ARTICLE]));
    expect((await fetchNews(store)).isSuccess).toBe(true);

    expect(await stored('news')).toEqual(before);
    expect(selectFeedCacheEntry(store.getState(), 'news')).toBe(beforeState);
  });

  it('each store only updates its own Redux state', async () => {
    const first = newStore();
    const second = newStore();
    await fetchNews(first);
    expect(selectFeedCacheEntry(first.getState(), 'news')).not.toBeNull();
    expect(selectFeedCacheEntry(second.getState(), 'news')).toBeNull();
  });

  it('a previous session’s stored cache is replaced only by a new success', async () => {
    await saveFeedCache('news', NEWS, Date.parse('2026-12-13T08:00:00.000Z'));
    const before = await stored('news');
    const store = newStore();

    respond = () => Promise.reject(new TypeError('Network request failed'));
    await fetchNews(store);
    expect(await stored('news')).toEqual(before);

    respond = () => jsonResponse(newsPage([SECOND_ARTICLE]));
    await fetchNews(store);
    expect(await storedIds('news')).toEqual([`news-${SECOND_ARTICLE.id}`]);
  });
});
