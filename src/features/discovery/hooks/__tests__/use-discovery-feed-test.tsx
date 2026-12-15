import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';

import { apodImageCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import {
  selectDiscoveryFeed,
  selectRefreshFailed,
  useDiscoveryFeed,
  type LiveFeedState,
} from '@/features/discovery/hooks/use-discovery-feed';
import { normalizeApod, normalizeNewsArticles } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { feedCacheStorageKey, saveFeedCache } from '@/features/offline/feed-cache';
import type { FeedCacheEntry, FeedCacheHydration } from '@/features/offline/feed-cache-slice';
import { baseApi } from '@/services/api/base-api';
import { setupStore, type AppStore } from '@/store';
import { interceptNextRead } from '@/test-utils/async-storage';
import { apodDateFromUrl, isApodListUrl, isNewsListUrl, jsonResponse } from '@/test-utils/home-fetch';

const NEWS: DiscoveryItem[] = normalizeNewsArticles(newsArticlesPage.results);
const APOD_ITEM = normalizeApod(apodImageCurrent);
if (!APOD_ITEM) throw new Error('fixture did not normalise');
const SAVED_AT = '2026-12-13T08:15:00.000Z';
const CACHE: FeedCacheEntry = { items: [NEWS[1]], savedAt: SAVED_AT };
const ERROR = { status: 503, data: null } as const;

const live = (overrides: Partial<LiveFeedState> = {}): LiveFeedState => ({
  data: undefined,
  isError: false,
  error: undefined,
  ...overrides,
});

describe('selectDiscoveryFeed', () => {
  const hydrations: FeedCacheHydration[] = ['pending', 'loaded', 'failed'];

  it('prefers a non-empty live list over the saved one (no "Last updated" time)', () => {
    for (const hydration of hydrations) {
      expect(selectDiscoveryFeed(live({ data: NEWS }), CACHE, hydration)).toEqual({
        items: NEWS,
        origin: 'live',
        savedAt: null,
        isLoading: false,
        isEmpty: false,
        error: undefined,
      });
    }
  });

  it('keeps a live list that RTK Query kept through a failed refresh', () => {
    const view = selectDiscoveryFeed(live({ data: NEWS, isError: true, error: ERROR }), CACHE, 'loaded');
    expect(view.origin).toBe('live');
    expect(view.items).toBe(NEWS);
    expect(view.error).toBeUndefined();
  });

  it.each([
    ['while the live request is loading', live()],
    ['after the live request failed', live({ isError: true, error: ERROR })],
    ['when the live response is empty', live({ data: [] })],
  ])('shows the saved list %s, with its savedAt', (_label, state) => {
    expect(selectDiscoveryFeed(state, CACHE, 'loaded')).toEqual({
      items: CACHE.items,
      origin: 'cache',
      savedAt: SAVED_AT,
      isLoading: false,
      isEmpty: false,
      error: undefined,
    });
  });

  it('shows a list saved this session even if the launch read failed', () => {
    expect(selectDiscoveryFeed(live({ isError: true, error: ERROR }), CACHE, 'failed').origin).toBe('cache');
  });

  it.each([
    ['a failed request', live({ isError: true, error: ERROR })],
    ['an empty response', live({ data: [] })],
    ['a pending request', live()],
  ])('keeps loading (no premature error/empty) while the saved list is still being read: %s', (_label, state) => {
    const view = selectDiscoveryFeed(state, null, 'pending');
    expect(view).toEqual({ items: [], origin: 'live', savedAt: null, isLoading: true, isEmpty: false, error: undefined });
  });

  it.each(['loaded', 'failed'] as const)('no saved list (%s) + failed request → error', (hydration) => {
    expect(selectDiscoveryFeed(live({ isError: true, error: ERROR }), null, hydration)).toEqual({
      items: [],
      origin: 'live',
      savedAt: null,
      isLoading: false,
      isEmpty: false,
      error: ERROR,
    });
  });

  it('no saved list + empty response → empty state', () => {
    expect(selectDiscoveryFeed(live({ data: [] }), null, 'loaded')).toEqual({
      items: [],
      origin: 'live',
      savedAt: null,
      isLoading: false,
      isEmpty: true,
      error: undefined,
    });
  });

  it('no saved list + request in flight (e.g. a Retry) → loading', () => {
    const view = selectDiscoveryFeed(live({ error: ERROR }), null, 'loaded'); // `isError` false while pending
    expect(view.isLoading).toBe(true);
    expect(view.error).toBeUndefined();
  });

  it('exactly one display state holds in every combination', () => {
    const lives = [live(), live({ data: [] }), live({ data: NEWS }), live({ isError: true, error: ERROR })];
    for (const state of lives) {
      for (const cache of [null, CACHE]) {
        for (const hydration of hydrations) {
          const view = selectDiscoveryFeed(state, cache, hydration);
          const states = [view.items.length > 0, view.isLoading, view.error !== undefined, view.isEmpty];
          expect(states.filter(Boolean)).toHaveLength(1);
          expect(view.savedAt !== null).toBe(view.origin === 'cache');
        }
      }
    }
  });
});

describe('selectRefreshFailed (T36)', () => {
  const failed = (state: LiveFeedState, cache: FeedCacheEntry | null, isOnline: boolean | null) =>
    selectRefreshFailed(selectDiscoveryFeed(state, cache, 'loaded'), state, isOnline);

  it('is true when the latest request failed while the saved list is shown, online', () => {
    expect(failed(live({ isError: true, error: ERROR }), CACHE, true)).toBe(true);
  });

  it('is true when a refresh failed while earlier live data is still shown, online', () => {
    expect(failed(live({ data: NEWS, isError: true, error: ERROR }), CACHE, true)).toBe(true);
    expect(failed(live({ data: NEWS, isError: true, error: ERROR }), null, true)).toBe(true);
  });

  it.each([false, null])('is false while connectivity is %p (offline: the banner explains it; unknown: not yet known)', (isOnline) => {
    expect(failed(live({ isError: true, error: ERROR }), CACHE, isOnline)).toBe(false);
  });

  it.each([
    ['nothing to show: the section shows its full error state instead', live({ isError: true, error: ERROR }), null],
    ['a request in flight (isError false while pending)', live({ error: ERROR }), CACHE],
    ['a successful refresh', live({ data: NEWS }), CACHE],
    ['a valid empty response (not a failure)', live({ data: [] }), CACHE],
  ])('is false for %s', (_label, state, cache) => {
    expect(failed(state, cache, true)).toBe(false);
  });
});

describe('useDiscoveryFeed', () => {
  type Pending = { url: string; resolve: (response: Response) => void; reject: (error: Error) => void };
  let pending: Pending[];
  let fetchSpy: jest.SpiedFunction<typeof fetch>;
  let store: AppStore;

  /** Every request waits until the test answers it. */
  const holdRequests = () =>
    fetchSpy.mockImplementation(
      (input) =>
        new Promise<Response>((resolve, reject) => {
          pending.push({ url: (input as Request).url, resolve, reject });
        })
    );
  const answer = async (predicate: (url: string) => boolean, respond: (url: string) => Response | Error) => {
    await act(async () => {
      for (const request of pending.filter((p) => predicate(p.url))) {
        pending.splice(pending.indexOf(request), 1);
        const result = respond(request.url);
        if (result instanceof Error) request.reject(result);
        else request.resolve(result);
      }
    });
  };
  const newsPage = (results: unknown[]) => jsonResponse({ ...newsArticlesPage, count: results.length, results });
  const apodList = (url: string) => jsonResponse([{ ...apodImageCurrent, date: apodDateFromUrl(url) }]);
  const offline = () => new TypeError('Network request failed');

  function wrapper({ children }: { children: ReactNode }) {
    return <Provider store={store}>{children}</Provider>;
  }

  let unmounts: (() => Promise<void>)[];
  /** Renders the hook and remembers it, so afterEach can unmount it before resetting the API. */
  async function renderFeed(source: 'news' | 'apod') {
    const rendered = await renderHook(() => useDiscoveryFeed(source), { wrapper });
    unmounts.push(rendered.unmount);
    return rendered;
  }

  async function storeWithSaved({ news, apod }: { news?: DiscoveryItem[]; apod?: DiscoveryItem[] }) {
    if (news) await saveFeedCache('news', news, Date.parse(SAVED_AT));
    if (apod) await saveFeedCache('apod', apod, Date.parse(SAVED_AT));
    store = setupStore();
    // Wait for the launch hydration itself, not a fixed number of ticks (a single tick was too
    // short on a busy machine and left it `pending`).
    await waitFor(() => expect(store.getState().feedCache.hydration).toEqual({ news: 'loaded', apod: 'loaded' }));
  }

  beforeEach(async () => {
    await AsyncStorage.clear();
    unmounts = [];
    pending = [];
    fetchSpy = jest.spyOn(globalThis, 'fetch');
    holdRequests();
  });

  afterEach(async () => {
    await answer(() => true, offline); // settle anything unanswered (no hanging 15 s timers)
    // Unmount first: an unsubscribe schedules RTK's unused-data removal timer, which the reset
    // below then clears (otherwise it outlives the test file).
    for (const unmount of unmounts.splice(0)) {
      await unmount();
    }
    await act(async () => {
      store.dispatch(baseApi.util.resetApiState());
    });
    await new Promise((resolve) => setTimeout(resolve, 0));
    fetchSpy.mockRestore();
  });

  it('shows the saved news while the live request is loading, then switches to live data', async () => {
    await storeWithSaved({ news: [NEWS[1]] });
    const { result } = await renderFeed('news');

    expect(result.current).toMatchObject({ items: [NEWS[1]], origin: 'cache', savedAt: SAVED_AT, isLoading: false });

    await answer(isNewsListUrl, () => newsPage(newsArticlesPage.results));
    await waitFor(() => expect(result.current).toMatchObject({ items: NEWS, origin: 'live', savedAt: null }));
  });

  it('keeps the saved news when the live request fails (offline)', async () => {
    await storeWithSaved({ news: [NEWS[1]] });
    const { result } = await renderFeed('news');

    await answer(isNewsListUrl, offline);
    await waitFor(() => expect(store.getState().api.queries['getNewsArticles({"limit":20})']?.status).toBe('rejected'));
    expect(result.current).toMatchObject({ items: [NEWS[1]], origin: 'cache', savedAt: SAVED_AT, error: undefined });
  });

  it('keeps the saved news when the live response is empty', async () => {
    await storeWithSaved({ news: [NEWS[1]] });
    const { result } = await renderFeed('news');

    await answer(isNewsListUrl, () => newsPage([]));
    await waitFor(() => expect(store.getState().api.queries['getNewsArticles({"limit":20})']?.status).toBe('fulfilled'));
    expect(result.current).toMatchObject({ items: [NEWS[1]], origin: 'cache', isEmpty: false });
  });

  it('without a saved list: a failure gives the error state', async () => {
    await storeWithSaved({});
    const { result } = await renderFeed('news');
    expect(result.current.isLoading).toBe(true);

    await answer(isNewsListUrl, offline);
    await waitFor(() => expect(result.current).toMatchObject({ items: [], origin: 'live', isLoading: false }));
    expect(result.current.error).toEqual(expect.objectContaining({ status: 'FETCH_ERROR' }));
  });

  it('without a saved list: an empty response gives the empty state', async () => {
    await storeWithSaved({});
    const { result } = await renderFeed('news');
    await answer(isNewsListUrl, () => newsPage([]));
    await waitFor(() =>
      expect(result.current).toMatchObject({ items: [], isEmpty: true, isLoading: false, error: undefined })
    );
  });

  it('stays loading while the saved list is still being read, then shows it', async () => {
    await saveFeedCache('news', [NEWS[1]], Date.parse(SAVED_AT));
    const stored = await AsyncStorage.getItem(feedCacheStorageKey('news'));
    let release: (value: string | null) => void = () => undefined;
    interceptNextRead(
      feedCacheStorageKey('news'),
      () =>
        new Promise((resolve) => {
          release = resolve;
        })
    );
    store = setupStore();
    const { result } = await renderFeed('news');

    await answer(isNewsListUrl, offline); // the request fails before the read finishes
    await waitFor(() => expect(store.getState().api.queries['getNewsArticles({"limit":20})']?.status).toBe('rejected'));
    expect(result.current).toMatchObject({ items: [], isLoading: true, error: undefined });

    await act(async () => {
      release(stored);
    });
    await waitFor(() => expect(result.current).toMatchObject({ items: [NEWS[1]], origin: 'cache', savedAt: SAVED_AT }));
  });

  it('APOD uses its own saved list and request', async () => {
    await storeWithSaved({ apod: [APOD_ITEM] });
    const { result } = await renderFeed('apod');

    expect(pending.map((p) => p.url).every(isApodListUrl)).toBe(true);
    expect(result.current).toMatchObject({ items: [APOD_ITEM], origin: 'cache', savedAt: SAVED_AT });
    await answer(isApodListUrl, apodList);
    await waitFor(() => expect(result.current.origin).toBe('live'));
    expect(result.current.items[0].title).toBe(APOD_ITEM.title);
  });

  it('news and APOD stay independent: one failing, one live; Retry refetches only its source', async () => {
    await storeWithSaved({ news: [NEWS[1]] });
    const news = await renderFeed('news');
    const apod = await renderFeed('apod');
    expect(pending.filter((p) => isNewsListUrl(p.url))).toHaveLength(1);
    expect(pending.filter((p) => isApodListUrl(p.url))).toHaveLength(1);

    await answer(isNewsListUrl, offline);
    await answer(isApodListUrl, apodList);
    await waitFor(() => expect(apod.result.current).toMatchObject({ origin: 'live', savedAt: null }));
    await waitFor(() => expect(store.getState().api.queries['getNewsArticles({"limit":20})']?.status).toBe('rejected'));
    expect(news.result.current.origin).toBe('cache');

    fetchSpy.mockClear();
    await act(async () => {
      void news.result.current.refetch();
    });
    const urls = fetchSpy.mock.calls.map(([input]) => (input as Request).url);
    expect(urls).toHaveLength(1);
    expect(isNewsListUrl(urls[0])).toBe(true);
    expect(apod.result.current.origin).toBe('live');
  });

  it('several users of the same source share one request', async () => {
    await storeWithSaved({});
    await renderFeed('news');
    await renderFeed('news');
    expect(pending).toHaveLength(1);
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
  });
});
