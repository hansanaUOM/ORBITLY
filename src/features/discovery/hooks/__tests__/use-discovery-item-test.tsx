import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';

import { apodImageCurrent, apodVideoCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { apodApi } from '@/features/discovery/api/apod-api';
import { newsApi } from '@/features/discovery/api/news-api';
import { useDiscoveryItem, type DiscoveryItemState } from '@/features/discovery/hooks/use-discovery-item';
import { normalizeApod, normalizeNewsArticle } from '@/features/discovery/normalizers';
import { AppErrorMessages } from '@/services/api/app-error';
import { baseApi } from '@/services/api/base-api';
import { NASA_APOD_BASE_URL, SPACEFLIGHT_NEWS_BASE_URL } from '@/services/config';
import { setupStore, type AppStore } from '@/store';
import { apodDateFromUrl, apodListResponseFor, jsonResponse } from '@/test-utils/home-fetch';

// Real store + real news/APOD endpoints; only `fetch` is mocked with real API responses.
const [article41423, article41422] = newsArticlesPage.results;
const NEWS_ITEM = normalizeNewsArticle(article41423);
const APOD_ITEM = normalizeApod(apodImageCurrent); // 2026-12-13
const ARTICLE_URL = `${SPACEFLIGHT_NEWS_BASE_URL}/articles/41423/`;
const APOD_URL = `${NASA_APOD_BASE_URL}/261213`;

let store: AppStore;
let fetchSpy: jest.SpiedFunction<typeof fetch>;
let settleUnanswered: (() => void)[] = [];
const unanswered = () =>
  new Promise<Response>((_resolve, reject) => {
    settleUnanswered.push(() => reject(new TypeError('Network request failed')));
  });

beforeEach(async () => {
  // T34: the resolver also reads the feed cache, which every successful list load saves (T32);
  // start each test without a saved list.
  await AsyncStorage.clear();
  store = setupStore();
  fetchSpy = jest.spyOn(globalThis, 'fetch');
});

afterEach(async () => {
  await act(async () => {
    settleUnanswered.forEach((settle) => settle());
    settleUnanswered = [];
    store.dispatch(baseApi.util.resetApiState());
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  fetchSpy.mockRestore();
});

const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
const renderResolver = (id: unknown) =>
  renderHook((props: { id: unknown }) => useDiscoveryItem(props.id), { wrapper, initialProps: { id } });

const requestedUrls = () => fetchSpy.mock.calls.map(([input]) => (input as Request).url);
/** Answers by exact URL; anything else is a test error. */
const serve = (routes: Record<string, () => Response | Promise<Response>>) =>
  fetchSpy.mockImplementation(async (input) => {
    const respond = routes[(input as Request).url];
    if (!respond) throw new Error(`Unexpected request to ${(input as Request).url}`);
    return respond();
  });

const statusOf = (state: DiscoveryItemState) => state.status;

describe('ID validation', () => {
  it.each([
    undefined,
    '',
    'news',
    'news-',
    'news-0',
    'news-007',
    'news-1.5',
    'news-41423/../../users',
    'apod-2026-02-30',
    'apod-1995-06-15',
    'apod-26-12-13',
    'APOD-2026-12-13',
    'nasa-2026-12-13',
    '41423',
    ['news-41423'],
    42,
  ])('treats %p as not found, without any request', async (id) => {
    const { result } = await renderResolver(id);

    expect(result.current).toEqual({ status: 'not-found', reason: 'invalid-id' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('rejects a valid-looking APOD date the API cannot address (after 2094) without a request', async () => {
    const { result } = await renderResolver('apod-2095-01-01');

    await waitFor(() => expect(result.current).toEqual({ status: 'not-found', reason: 'invalid-id' }));
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});

describe('cache-first resolution', () => {
  it('reuses a news item from a cached news list without requesting the article', async () => {
    serve({ [`${SPACEFLIGHT_NEWS_BASE_URL}/articles/?limit=20`]: () => jsonResponse(newsArticlesPage) });
    await store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 20 }));

    const { result } = await renderResolver('news-41422');

    expect(result.current).toEqual({
      status: 'ready',
      item: normalizeNewsArticle(article41422),
      origin: 'cache',
      source: 'list-cache', // T34
    });
    expect(requestedUrls()).toEqual([`${SPACEFLIGHT_NEWS_BASE_URL}/articles/?limit=20`]);
  });

  it('finds the item in any cached news list, whatever its limit', async () => {
    serve({ [`${SPACEFLIGHT_NEWS_BASE_URL}/articles/?limit=5`]: () => jsonResponse(newsArticlesPage) });
    await store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 5 }));

    const { result } = await renderResolver('news-41423');

    expect(result.current).toMatchObject({ status: 'ready', origin: 'cache', item: NEWS_ITEM });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('reuses an APOD from a cached recent-APOD list without requesting the date', async () => {
    let listDate = '';
    fetchSpy.mockImplementation(async (input) => {
      const { url } = input as Request;
      listDate = apodDateFromUrl(url);
      return apodListResponseFor(url, apodVideoCurrent);
    });
    await store.dispatch(apodApi.endpoints.getRecentApod.initiate({ days: 3 }));

    const { result } = await renderResolver(`apod-${listDate}`);

    expect(result.current).toMatchObject({
      status: 'ready',
      origin: 'cache',
      source: 'list-cache', // T34
      item: { id: `apod-${listDate}`, mediaType: 'video', title: 'Parker: Sounds of the Solar Wind' },
    });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('does not use a cached list of the other source', async () => {
    serve({
      [`${SPACEFLIGHT_NEWS_BASE_URL}/articles/?limit=20`]: () => jsonResponse(newsArticlesPage),
      [APOD_URL]: () => jsonResponse(apodImageCurrent),
    });
    await store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 20 }));

    const { result } = await renderResolver('apod-2026-12-13');

    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', origin: 'request' }));
    expect(requestedUrls()).toContain(APOD_URL);
  });
});

describe('individual requests', () => {
  it('fetches an uncached news article by its numeric source ID', async () => {
    serve({ [ARTICLE_URL]: () => jsonResponse(article41423) });

    const { result } = await renderResolver('news-41423');

    await waitFor(() => expect(result.current).toEqual({ status: 'ready', item: NEWS_ITEM, origin: 'request', source: 'item-cache' }));
    expect(requestedUrls()).toEqual([ARTICLE_URL]);
  });

  it('fetches an uncached APOD by its date (YYMMDD in the URL)', async () => {
    serve({ [APOD_URL]: () => jsonResponse(apodImageCurrent) });

    const { result } = await renderResolver('apod-2026-12-13');

    await waitFor(() => expect(result.current).toEqual({ status: 'ready', item: APOD_ITEM, origin: 'request', source: 'item-cache' }));
    expect(requestedUrls()).toEqual([APOD_URL]);
  });

  it('stays loading while the request is in flight', async () => {
    fetchSpy.mockImplementation(unanswered);

    const { result } = await renderResolver('news-41423');

    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    expect(result.current).toEqual({ status: 'loading' });
  });

  it.each([
    ['news', 'news-41423', ARTICLE_URL, { detail: 'No Article matches the given query.' }],
    ['APOD', 'apod-2026-12-13', APOD_URL, { code: 'apod_basic_not_found', message: 'APOD not found.' }],
  ])('turns a %s 404 into "not found" (no Retry)', async (_source, id, url, body) => {
    serve({ [url]: () => jsonResponse(body, 404) });

    const { result } = await renderResolver(id);

    await waitFor(() => expect(result.current).toEqual({ status: 'not-found', reason: 'missing' }));
  });

  it.each([
    ['offline', () => Promise.reject(new TypeError('Network request failed')), 'network'],
    ['a 500', () => Promise.resolve(jsonResponse({ detail: 'boom' }, 500)), 'server'],
    ['a 503', () => Promise.resolve(jsonResponse({ detail: 'down' }, 503)), 'server'],
    ['a 429', () => Promise.resolve(jsonResponse({ detail: 'slow down' }, 429)), 'rate-limited'],
  ] as const)('keeps %s as a retryable error, never "not found"', async (_name, respond, kind) => {
    fetchSpy.mockImplementation(respond);

    const { result } = await renderResolver('news-41423');

    await waitFor(() => expect(statusOf(result.current)).toBe('error'));
    expect(result.current).toMatchObject({ error: { kind, message: AppErrorMessages[kind] } });
  });

  it('Retry refetches only the failed item request, then shows the item', async () => {
    fetchSpy.mockRejectedValueOnce(new TypeError('Network request failed'));
    const { result } = await renderResolver('news-41423');
    await waitFor(() => expect(statusOf(result.current)).toBe('error'));
    serve({ [ARTICLE_URL]: () => jsonResponse(article41423) });

    await act(async () => {
      if (result.current.status === 'error') result.current.retry();
    });

    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', item: NEWS_ITEM }));
    expect(requestedUrls()).toEqual([ARTICLE_URL, ARTICLE_URL]);
  });

  it.each([
    ['a different article', 'news-41423', ARTICLE_URL, () => jsonResponse(article41422)],
    ['an APOD for another date', 'apod-2026-12-13', APOD_URL, () => jsonResponse(apodVideoCurrent)],
    ['a malformed body', 'news-41423', ARTICLE_URL, () => jsonResponse({ id: 41423 })],
  ])('treats %s as "not found" with Retry, never showing it', async (_name, id, url, respond) => {
    serve({ [url]: respond });

    const { result } = await renderResolver(id);

    await waitFor(() => expect(result.current).toMatchObject({ status: 'not-found', reason: 'unusable' }));
    expect(result.current).toHaveProperty('retry', expect.any(Function));
  });
});

describe('route ID changes', () => {
  it('never shows the previous item under a new ID while the new one loads', async () => {
    let releaseSecond: () => void = () => undefined;
    fetchSpy.mockImplementation((input) => {
      const { url } = input as Request;
      if (url === ARTICLE_URL) return Promise.resolve(jsonResponse(article41423));
      return new Promise((resolve) => {
        releaseSecond = () => resolve(jsonResponse(article41422));
      });
    });
    const { result, rerender } = await renderResolver('news-41423');
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', item: { id: 'news-41423' } }));

    await rerender({ id: 'news-41422' });

    // Not the old article: loading until the new one arrives.
    expect(result.current).toEqual({ status: 'loading' });
    await act(async () => releaseSecond());
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', item: { id: 'news-41422' } }));
  });

  it('switches from a valid item to "not found" for an invalid ID, without a request', async () => {
    serve({ [ARTICLE_URL]: () => jsonResponse(article41423) });
    const { result, rerender } = await renderResolver('news-41423');
    await waitFor(() => expect(statusOf(result.current)).toBe('ready'));

    await rerender({ id: 'news-abc' });

    expect(result.current).toEqual({ status: 'not-found', reason: 'invalid-id' });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('switches between sources (news → APOD) without mixing results', async () => {
    serve({ [ARTICLE_URL]: () => jsonResponse(article41423), [APOD_URL]: () => jsonResponse(apodImageCurrent) });
    const { result, rerender } = await renderResolver('news-41423');
    await waitFor(() => expect(result.current).toMatchObject({ item: { id: 'news-41423' } }));

    await rerender({ id: 'apod-2026-12-13' });

    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', item: { id: 'apod-2026-12-13' } }));
  });
});
