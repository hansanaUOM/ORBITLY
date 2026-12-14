import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

import { newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import {
  DEFAULT_NEWS_LIMIT,
  INVALID_NEWS_ID_ERROR,
  MAX_NEWS_LIMIT,
  NEWS_ARTICLE_TAG,
  NEWS_LIST_TAG_ID,
  newsApi,
  toNewsLimit,
  useGetNewsArticleQuery,
  useGetNewsArticlesQuery,
} from '@/features/discovery/api/news-api';
import type { DiscoveryItem } from '@/features/discovery/types';
import { toAppError, type AppErrorKind } from '@/services/api/app-error';
import { baseApi, REQUEST_TIMEOUT_MS } from '@/services/api/base-api';
import { SPACEFLIGHT_NEWS_BASE_URL } from '@/services/config';
import { setupStore, type AppStore } from '@/store';

// Mocked fetch only: the suite never calls the live API. Bodies are real responses (T20 fixtures).
const [article41423, article41422] = newsArticlesPage.results;

const expected41423: DiscoveryItem = {
  id: 'news-41423',
  source: 'news',
  sourceId: '41423',
  title: 'What’s Happening in Space Policy December 13-19, 2026',
  summary:
    'Here is SpacePolicyOnline.com’s list of space policy events for the week of December 13-19, 2026 and any insight we can offer about them. The House and Senate are in session […]',
  imageUrl: 'https://spacepolicyonline.com/wp-content/uploads/2025/11/Mike-Johnson-official-photo-200x300.jpg',
  mediaType: 'article',
  publishedAt: '2026-12-13T17:08:30Z',
  sourceName: 'SpacePolicyOnline.com',
  externalUrl: 'https://spacepolicyonline.com/news/whats-happening-in-space-policy-december-13-19-2026/',
  credit: 'Marcia Smith',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const text = (body: string, status: number, contentType = 'text/plain; charset=UTF-8') =>
  new Response(body, { status, headers: { 'Content-Type': contentType } });

let store: AppStore;
let fetchSpy: jest.SpiedFunction<typeof fetch>;
let usingFakeTimers = false;

beforeEach(() => {
  store = setupStore();
  fetchSpy = jest.spyOn(globalThis, 'fetch');
});

afterEach(async () => {
  store.dispatch(baseApi.util.resetApiState());
  fetchSpy.mockRestore();
  if (usingFakeTimers) {
    await jest.runOnlyPendingTimersAsync();
    jest.useRealTimers();
    usingFakeTimers = false;
  }
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const getList = (limit: number) =>
  store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit }, { subscribe: false }));
const getArticle = (id: string) =>
  store.dispatch(newsApi.endpoints.getNewsArticle.initiate(id, { subscribe: false }));

/** The Request passed to fetch (fetchBaseQuery calls `fetch(request)`). */
const requestAt = (index: number) => fetchSpy.mock.calls[index][0] as Request;

const errorOf = (result: { error?: unknown }) => result.error as FetchBaseQueryError | undefined;
const kindOf = (result: { error?: unknown }): AppErrorKind => toAppError(errorOf(result)).kind;

describe('shared API integration', () => {
  it('injects into the shared baseApi (same instance, reducer path "api")', async () => {
    expect(newsApi).toBe(baseApi);
    expect(newsApi.reducerPath).toBe('api');

    fetchSpy.mockResolvedValue(json(newsArticlesPage));
    await getList(2);

    // The result lives in the store's single `api` slice, under this endpoint.
    const entries = Object.values(store.getState().api.queries);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ endpointName: 'getNewsArticles', status: 'fulfilled' });
  });

  it('exports the generated hooks', () => {
    expect(useGetNewsArticlesQuery).toBe(newsApi.endpoints.getNewsArticles.useQuery);
    expect(useGetNewsArticleQuery).toBe(newsApi.endpoints.getNewsArticle.useQuery);
  });
});

describe('getNewsArticles', () => {
  it('requests GET /articles/ with the requested limit', async () => {
    fetchSpy.mockResolvedValue(json(newsArticlesPage));

    await getList(2);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(requestAt(0).url).toBe(`${SPACEFLIGHT_NEWS_BASE_URL}/articles/?limit=2`);
    expect(requestAt(0).url).toBe('https://api.spaceflightnewsapi.net/v4/articles/?limit=2');
    expect(requestAt(0).method).toBe('GET');
  });

  it.each([
    [0, 1], // the server would silently use its default (10)
    [-5, 1],
    [2.9, 2],
    [MAX_NEWS_LIMIT + 1, MAX_NEWS_LIMIT], // big pages are slow / time out at the CDN
    [Number.NaN, DEFAULT_NEWS_LIMIT],
    [Number.POSITIVE_INFINITY, DEFAULT_NEWS_LIMIT],
  ])('clamps limit %p to %p', async (limit, sent) => {
    expect(toNewsLimit(limit)).toBe(sent);
    fetchSpy.mockResolvedValue(json(newsArticlesPage));

    await getList(limit);

    expect(requestAt(0).url).toBe(`${SPACEFLIGHT_NEWS_BASE_URL}/articles/?limit=${sent}`);
  });

  it('returns the articles normalised to DiscoveryItems, in server order', async () => {
    fetchSpy.mockResolvedValue(json(newsArticlesPage));

    const result = await getList(2);

    expect(result.error).toBeUndefined();
    expect(result.data).toHaveLength(2);
    expect(result.data?.[0]).toEqual(expected41423);
    expect(result.data?.[1]).toMatchObject({ id: 'news-41422', sourceName: 'NASA', mediaType: 'article' });
    // No DTO fields leak into the app model.
    expect(result.data?.[0]).not.toHaveProperty('image_url');
    expect(result.data?.[0]).not.toHaveProperty('news_site');
  });

  it('serves a repeated request for the same limit from the cache', async () => {
    fetchSpy.mockResolvedValue(json(newsArticlesPage));
    const subscription = store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 2 }));
    await subscription;

    const again = await getList(2);

    expect(again.data).toHaveLength(2);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    subscription.unsubscribe();
  });

  it('excludes malformed articles and keeps the valid ones', async () => {
    fetchSpy.mockResolvedValue(
      json({
        ...newsArticlesPage,
        results: [
          { ...article41423, title: '   ' }, // blank title
          article41422,
          { ...article41423, id: '41423' }, // ID not a number
          null,
          { ...article41423, id: 41420, image_url: 'http://insecure.example/a.jpg' }, // valid, no image
          article41422, // duplicate
        ],
      })
    );

    const result = await getList(6);

    expect(result.data?.map((item) => item.id)).toEqual(['news-41422', 'news-41420']);
    expect(result.data?.[1].imageUrl).toBeNull();
  });

  it('returns an empty list (not an error) when the API genuinely has no articles', async () => {
    fetchSpy.mockResolvedValue(json({ count: 0, next: null, previous: null, results: [] }));

    const result = await getList(10);

    expect(result.error).toBeUndefined();
    expect(result.data).toEqual([]);
  });

  it('rejects a page whose articles are all unusable instead of reporting it as empty', async () => {
    fetchSpy.mockResolvedValue(json({ ...newsArticlesPage, results: [{ id: 1 }, { title: 'No ID' }] }));

    const result = await getList(2);

    expect(result.data).toBeUndefined();
    expect(kindOf(result)).toBe('invalid-response');
  });

  it.each([
    ['null', null],
    ['an array', [article41423]],
    ['an object without results', { count: 1 }],
    ['results that is not an array', { count: 1, results: { 0: article41423 } }],
    ['a single article', article41423],
    ['a string', 'ok'],
  ])('rejects a 200 response that is %s as an invalid response', async (_name, body) => {
    fetchSpy.mockResolvedValue(json(body));

    const result = await getList(2);

    expect(result.data).toBeUndefined();
    expect(errorOf(result)).toEqual({
      status: 'PARSING_ERROR',
      originalStatus: 200,
      data: '',
      error: 'Invalid Spaceflight News response',
    });
    expect(kindOf(result)).toBe('invalid-response');
    expect(store.getState().api.queries['getNewsArticles({"limit":2})']).toMatchObject({ status: 'rejected' });
  });

  it('rejects a non-JSON 200 page (e.g. a captive-portal login page)', async () => {
    fetchSpy.mockResolvedValue(text('<html>Sign in to Wi-Fi</html>', 200, 'text/html'));

    const result = await getList(2);

    expect(kindOf(result)).toBe('invalid-response');
    expect(errorOf(result)).toMatchObject({ data: '' }); // the raw page isn't kept in state
  });
});

describe('getNewsArticle', () => {
  it('requests GET /articles/{id}/ for the given article ID', async () => {
    fetchSpy.mockResolvedValue(json(article41423));

    await getArticle('41423');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(requestAt(0).url).toBe(`${SPACEFLIGHT_NEWS_BASE_URL}/articles/41423/`);
    expect(requestAt(0).method).toBe('GET');
  });

  it('returns the article normalised to a DiscoveryItem', async () => {
    fetchSpy.mockResolvedValue(json(article41423));

    const result = await getArticle('41423');

    expect(result.error).toBeUndefined();
    expect(result.data).toEqual(expected41423);
  });

  it.each([
    ['missing title', { ...article41423, title: undefined }],
    ['an HTML-only title', { ...article41423, title: '<b></b>' }],
    ['a different article', article41422],
    ['a list page', newsArticlesPage],
    ['null', null],
  ])('rejects a response with %s as an invalid response', async (_name, body) => {
    fetchSpy.mockResolvedValue(json(body));

    const result = await getArticle('41423');

    expect(result.data).toBeUndefined();
    expect(kindOf(result)).toBe('invalid-response');
  });

  it.each(['', 'abc', '0', '-1', '007', '41423/../../users', 'news-41423', '1.5'])(
    'rejects malformed ID %p without sending a request',
    async (id) => {
      const result = await getArticle(id);

      expect(fetchSpy).not.toHaveBeenCalled();
      expect(errorOf(result)).toEqual(INVALID_NEWS_ID_ERROR);
      expect(toAppError(errorOf(result))).toEqual(toAppError(INVALID_NEWS_ID_ERROR));
    }
  );
});

describe('errors (shared error handling)', () => {
  const endpoints = [
    ['getNewsArticles', () => getList(2)],
    ['getNewsArticle', () => getArticle('41423')],
  ] as const;

  describe.each(endpoints)('%s', (_name, run) => {
    it.each([
      [404, { detail: 'No Article matches the given query.' }, 'not-found'],
      [429, { detail: 'Request was throttled.' }, 'rate-limited'],
      [500, { detail: 'Server error' }, 'server'],
      [503, { detail: 'Unavailable' }, 'server'],
    ] as const)('propagates HTTP %i as %p and drops the response body', async (status, body, kind) => {
      fetchSpy.mockResolvedValue(json(body, status));

      const result = await run();

      expect(result.data).toBeUndefined();
      expect(errorOf(result)).toEqual({ status, data: null });
      expect(kindOf(result)).toBe(kind);
    });

    it('reports a non-JSON error page (Cloudflare 504) as a server error, not an invalid response', async () => {
      fetchSpy.mockResolvedValue(text('error code: 504', 504));

      const result = await run();

      expect(errorOf(result)).toEqual({ status: 504, data: null });
      expect(kindOf(result)).toBe('server');
    });

    it('reports a network failure as a network error without throwing', async () => {
      fetchSpy.mockRejectedValue(new TypeError('Network request failed'));

      const result = await run();

      expect(result.data).toBeUndefined();
      expect(errorOf(result)?.status).toBe('FETCH_ERROR');
      expect(kindOf(result)).toBe('network');
    });

    it('fails with a timeout after the shared 15 s limit', async () => {
      jest.useFakeTimers();
      usingFakeTimers = true;
      // Never answers; rejects like React Native's fetch when the request is aborted.
      fetchSpy.mockImplementation(
        (input) =>
          new Promise<Response>((_resolve, reject) => {
            (input as Request).signal.addEventListener('abort', () =>
              reject(new DOMException('Aborted', 'AbortError'))
            );
          })
      );

      const pending = run();
      await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
      const result = await pending;

      expect(errorOf(result)?.status).toBe('TIMEOUT_ERROR');
      expect(kindOf(result)).toBe('timeout');
    });
  });
});

describe('tags', () => {
  const listTag = { type: NEWS_ARTICLE_TAG, id: NEWS_LIST_TAG_ID };
  const articleTag = { type: NEWS_ARTICLE_TAG, id: 'news-41423' };

  /** Endpoint names of the cached queries that the given tags would invalidate. */
  const invalidatedBy = (tags: Parameters<typeof newsApi.util.selectInvalidatedBy>[1]) =>
    newsApi.util
      .selectInvalidatedBy(store.getState(), tags)
      .map(({ endpointName }) => endpointName)
      .sort();

  it('tags the list with LIST plus each item ID, and an article with its item ID', async () => {
    fetchSpy.mockImplementation(async (input) =>
      (input as Request).url.endsWith('/41423/') ? json(article41423) : json(newsArticlesPage)
    );
    const list = store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 2 }));
    const article = store.dispatch(newsApi.endpoints.getNewsArticle.initiate('41423'));
    await Promise.all([list, article]);

    expect(invalidatedBy([listTag])).toEqual(['getNewsArticles']);
    expect(invalidatedBy([articleTag])).toEqual(['getNewsArticle', 'getNewsArticles']);
    expect(invalidatedBy([{ type: NEWS_ARTICLE_TAG, id: 'news-41422' }])).toEqual(['getNewsArticles']);
    expect(invalidatedBy([{ type: NEWS_ARTICLE_TAG, id: 'news-1' }])).toEqual([]);

    list.unsubscribe();
    article.unsubscribe();
  });

  it('still tags failed queries, so invalidation retries them', async () => {
    fetchSpy.mockImplementation(async () => json({ detail: 'Unavailable' }, 503)); // a fresh Response per request
    const list = store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 2 }));
    const article = store.dispatch(newsApi.endpoints.getNewsArticle.initiate('41423'));
    await Promise.all([list, article]);

    expect(invalidatedBy([listTag])).toEqual(['getNewsArticles']);
    expect(invalidatedBy([articleTag])).toEqual(['getNewsArticle']);

    list.unsubscribe();
    article.unsubscribe();
  });

  it('refetches a subscribed list when its tag is invalidated and returns the new data', async () => {
    fetchSpy.mockResolvedValueOnce(json({ ...newsArticlesPage, results: [article41422] }));
    fetchSpy.mockResolvedValueOnce(json(newsArticlesPage));
    const list = store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 2 }));
    await list;

    store.dispatch(newsApi.util.invalidateTags([listTag]));

    await waitForFetchCount(2);
    const refreshed = await store.dispatch(
      newsApi.endpoints.getNewsArticles.initiate({ limit: 2 }, { subscribe: false })
    );
    expect(refreshed.data?.map((item) => item.id)).toEqual(['news-41423', 'news-41422']);
    list.unsubscribe();
  });

  async function waitForFetchCount(count: number) {
    for (let attempt = 0; attempt < 50 && fetchSpy.mock.calls.length < count; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    expect(fetchSpy).toHaveBeenCalledTimes(count);
  }
});
