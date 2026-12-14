import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

import { apodImageCurrent, apodVideoCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import {
  APOD_LIST_TAG_ID,
  APOD_TAG,
  apodApi,
  DEFAULT_APOD_DAYS,
  INVALID_APOD_DATE_ERROR,
  MAX_APOD_DAYS,
  recentApodWindow,
  toApodDateCode,
  toApodDays,
  useGetApodByDateQuery,
  useGetRecentApodQuery,
} from '@/features/discovery/api/apod-api';
import { newsApi } from '@/features/discovery/api/news-api';
import type { DiscoveryItem } from '@/features/discovery/types';
import { toAppError, type AppErrorKind } from '@/services/api/app-error';
import { baseApi, REQUEST_TIMEOUT_MS } from '@/services/api/base-api';
import { NASA_APOD_BASE_URL } from '@/services/config';
import { setupStore, type AppStore } from '@/store';

// Mocked fetch only: the suite never calls the live API. Entries are real APOD Basic responses
// (T20 fixtures, captured 2026-12-14); list bodies are arrays of them, as the API returns.

/** "Now" for these tests: 2026-12-14 03:00 UTC — before that day's APOD is published. */
const NOW = Date.UTC(2026, 11, 14, 3, 0);
const DAY = 86_400_000;

/** A real entry moved to another date (the list endpoint returns several such entries). */
const entryOn = (date: string, base: Record<string, unknown> = apodImageCurrent) => ({ ...base, date });

const expectedImage: DiscoveryItem = {
  id: 'apod-2026-12-13',
  source: 'apod',
  sourceId: '2026-12-13',
  title: 'Geminid Meteors over MAGIC Telescopes',
  summary: expect.stringMatching(/^What's crashing into Earth's atmosphere\? Last December it was gamma rays from/),
  imageUrl:
    'https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/GeminidsMagic2_Rosadzinski_6000.jpg',
  mediaType: 'image',
  publishedAt: '2026-12-13',
  sourceName: 'NASA APOD',
  externalUrl: 'https://science.nasa.gov/image-article/apod-2026-december-13-geminid-meteors-over-magic-telescopes/',
  credit: 'Marcin Rosadziński',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=UTF-8' } });

const text = (body: string, status: number, contentType = 'text/plain; charset=UTF-8') =>
  new Response(body, { status, headers: { 'Content-Type': contentType } });

let store: AppStore;
let fetchSpy: jest.SpiedFunction<typeof fetch>;
let dateNowSpy: jest.SpiedFunction<typeof Date.now>;
let usingFakeTimers = false;

beforeEach(() => {
  store = setupStore();
  fetchSpy = jest.spyOn(globalThis, 'fetch');
  dateNowSpy = jest.spyOn(Date, 'now').mockReturnValue(NOW);
});

afterEach(async () => {
  store.dispatch(baseApi.util.resetApiState());
  fetchSpy.mockRestore();
  if (usingFakeTimers) {
    await jest.runOnlyPendingTimersAsync();
    jest.useRealTimers();
    usingFakeTimers = false;
  }
  dateNowSpy.mockRestore();
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const getRecent = (days: number) =>
  store.dispatch(apodApi.endpoints.getRecentApod.initiate({ days }, { subscribe: false }));
const getByDate = (date: string) =>
  store.dispatch(apodApi.endpoints.getApodByDate.initiate(date, { subscribe: false }));

const requestAt = (index: number) => fetchSpy.mock.calls[index][0] as Request;
const errorOf = (result: { error?: unknown }) => result.error as FetchBaseQueryError | undefined;
const kindOf = (result: { error?: unknown }): AppErrorKind => toAppError(errorOf(result)).kind;
const idsOf = (result: { data?: DiscoveryItem[] }) => result.data?.map((item) => item.id);

const INVALID_RESPONSE = {
  status: 'PARSING_ERROR',
  originalStatus: 200,
  data: '',
  error: 'Invalid NASA APOD response',
};

describe('shared API integration', () => {
  it('injects into the shared baseApi (same instance, reducer path "api")', async () => {
    expect(apodApi).toBe(baseApi);
    expect(apodApi.reducerPath).toBe('api');

    fetchSpy.mockResolvedValue(json([apodImageCurrent]));
    await getRecent(7);

    const entries = Object.values(store.getState().api.queries);
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ endpointName: 'getRecentApod', status: 'fulfilled' });
  });

  it('exports the generated hooks', () => {
    expect(useGetRecentApodQuery).toBe(apodApi.endpoints.getRecentApod.useQuery);
    expect(useGetApodByDateQuery).toBe(apodApi.endpoints.getApodByDate.useQuery);
  });

  it('keeps an APOD outage from affecting the news endpoints in the same store', async () => {
    fetchSpy.mockImplementation(async (input) =>
      (input as Request).url.startsWith(NASA_APOD_BASE_URL) ? text('Service Unavailable', 503) : json(newsArticlesPage)
    );

    const [apod, news] = await Promise.all([
      getRecent(7),
      store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 2 }, { subscribe: false })),
    ]);

    expect(kindOf(apod)).toBe('server');
    expect(news.error).toBeUndefined();
    expect(news.data).toHaveLength(2);
  });
});

describe('date conversion', () => {
  it.each([
    ['2026-12-13', '261213'],
    ['1995-06-16', '950616'], // first APOD
    ['1999-12-31', '991231'],
    ['2000-01-01', '000101'],
    ['2024-02-29', '240229'],
    ['2094-12-31', '941231'], // last year YYMMDD can express
  ])('converts %s to %s', (date, code) => {
    expect(toApodDateCode(date)).toBe(code);
  });

  it.each([
    '1995-06-15', // before the first APOD
    '2095-01-01', // would be read as 1995
    '2026-02-30',
    '2025-02-29',
    '2026-13-01',
    '2026-1-01',
    '261213',
    ' 2026-12-13',
    '2026-12-13T00:00:00Z',
    'apod-2026-12-13',
    '',
  ])('rejects %p', (date) => {
    expect(toApodDateCode(date)).toBeNull();
  });

  it('searches from `days` days before today to today, in UTC', () => {
    expect(recentApodWindow(7, NOW)).toEqual({ from: '2026-12-07', to: '2026-12-14' });
    expect(recentApodWindow(1, NOW)).toEqual({ from: '2026-12-13', to: '2026-12-14' });
    // Month/year boundary.
    expect(recentApodWindow(5, Date.UTC(2027, 0, 2, 12))).toEqual({ from: '2026-12-28', to: '2027-01-02' });
    // Late in the UTC day is still the same UTC date, whatever the device time zone.
    expect(recentApodWindow(2, Date.UTC(2026, 11, 14, 23, 59))).toEqual({ from: '2026-12-12', to: '2026-12-14' });
  });
});

describe('getRecentApod', () => {
  it('requests the APOD Basic list with a YYMMDD date range and per_page = days', async () => {
    fetchSpy.mockResolvedValue(json([apodImageCurrent]));

    await getRecent(7);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(requestAt(0).method).toBe('GET');
    expect(requestAt(0).url).toBe(`${NASA_APOD_BASE_URL}?date_from=261207&date_to=261214&per_page=7`);
    expect(requestAt(0).url).toBe(
      'https://science.nasa.gov/wp-json/wp/v2/apod-basic?date_from=261207&date_to=261214&per_page=7'
    );
    expect(requestAt(0).url).not.toMatch(/api_key|start_date|end_date|count=/);
  });

  it.each([
    [0, 1],
    [-3, 1],
    [2.7, 2],
    [MAX_APOD_DAYS, MAX_APOD_DAYS],
    [MAX_APOD_DAYS + 1, MAX_APOD_DAYS], // the server caps per_page at 25
    [1000, MAX_APOD_DAYS],
    [Number.NaN, DEFAULT_APOD_DAYS],
    [Number.POSITIVE_INFINITY, DEFAULT_APOD_DAYS],
  ])('clamps days %p to %p (per_page and date_from follow)', async (days, sent) => {
    expect(toApodDays(days)).toBe(sent);
    fetchSpy.mockResolvedValue(json([apodImageCurrent]));

    await getRecent(days);

    const from = toApodDateCode(new Date(NOW - sent * DAY).toISOString().slice(0, 10));
    expect(requestAt(0).url).toBe(`${NASA_APOD_BASE_URL}?date_from=${from}&date_to=261214&per_page=${sent}`);
  });

  it('returns the entries normalised to DiscoveryItems (image and video)', async () => {
    fetchSpy.mockResolvedValue(json([apodImageCurrent, apodVideoCurrent]));

    const result = await getRecent(10);

    expect(result.error).toBeUndefined();
    expect(result.data).toEqual([
      expectedImage,
      expect.objectContaining({
        id: 'apod-2026-12-06',
        mediaType: 'video',
        // The still frame — never the video page (`url`/`permalink`).
        imageUrl:
          'https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/SolarWindSounds_Parker_first_frame.jpg',
        externalUrl: 'https://science.nasa.gov/image-article/apod-2026-december-6-parker-sounds-of-the-solar-wind/',
      }),
    ]);
    // HTML from the API is converted to plain text; DTO-only fields don't leak.
    result.data?.forEach((item) => {
      expect(`${item.title} ${item.summary} ${item.credit ?? ''}`).not.toMatch(/<[a-z/]|&amp;/i);
      expect(item).not.toHaveProperty('basic_html_url');
      expect(item).not.toHaveProperty('hdurl');
    });
  });

  it('returns entries newest first and never more than `days`', async () => {
    // Out of order, and more entries than asked for (as if the server ignored per_page). All three
    // are inside the searched window (2026-12-12 … 2026-12-14), so only the `days` limit removes one.
    fetchSpy.mockResolvedValue(json([entryOn('2026-12-12'), entryOn('2026-12-14'), entryOn('2026-12-13')]));

    const result = await getRecent(2);

    expect(idsOf(result)).toEqual(['apod-2026-12-14', 'apod-2026-12-13']);
  });

  it('returns fewer entries when fewer were published (no padding or invented entries)', async () => {
    fetchSpy.mockResolvedValue(json([entryOn('2026-12-13'), entryOn('2026-12-12')]));

    const result = await getRecent(7);

    expect(idsOf(result)).toEqual(['apod-2026-12-13', 'apod-2026-12-12']);
  });

  it('skips malformed entries, duplicates and entries outside the requested range', async () => {
    fetchSpy.mockResolvedValue(
      json([
        entryOn('2026-12-13'),
        { ...entryOn('2026-12-12'), title: '<p> </p>' }, // no usable title
        entryOn('2026-02-30'), // impossible date
        null,
        entryOn('2026-12-13'), // duplicate
        entryOn('2026-11-01'), // outside the range
        entryOn('2026-12-11'),
      ])
    );

    const result = await getRecent(7);

    expect(idsOf(result)).toEqual(['apod-2026-12-13', 'apod-2026-12-11']);
  });

  it('returns an empty list (not an error) for a valid empty response', async () => {
    fetchSpy.mockResolvedValue(json([]));

    const result = await getRecent(7);

    expect(result.error).toBeUndefined();
    expect(result.data).toEqual([]);
  });

  it.each([
    ['only malformed entries', [{ date: '2026-12-13' }, { title: 'No date' }]],
    ['only entries outside the range', [entryOn('2026-01-01'), entryOn('2026-12-31')]],
  ])('rejects a response with %s instead of reporting it as empty', async (_name, body) => {
    fetchSpy.mockResolvedValue(json(body));

    const result = await getRecent(7);

    expect(result.data).toBeUndefined();
    expect(errorOf(result)).toEqual(INVALID_RESPONSE);
  });

  it.each([
    ['null', null],
    ['a single entry instead of a list', apodImageCurrent],
    ['a WordPress error object', { code: 'rest_invalid_param', message: 'Invalid parameter(s)', data: { status: 400 } }],
    ['an object of entries', { 0: apodImageCurrent }],
    ['a string', 'ok'],
  ])('rejects a 200 response that is %s as an invalid response', async (_name, body) => {
    fetchSpy.mockResolvedValue(json(body));

    const result = await getRecent(7);

    expect(result.data).toBeUndefined();
    expect(errorOf(result)).toEqual(INVALID_RESPONSE);
    expect(kindOf(result)).toBe('invalid-response');
  });

  it('rejects invalid JSON and non-JSON 200 pages without keeping the raw body', async () => {
    fetchSpy.mockResolvedValueOnce(text('[{"date": "2026-12-13", ', 200, 'application/json'));
    fetchSpy.mockResolvedValueOnce(text('<html>Sign in to Wi-Fi</html>', 200, 'text/html'));

    const invalidJson = await getRecent(7);
    const htmlPage = await getRecent(8);

    expect(errorOf(invalidJson)).toEqual(INVALID_RESPONSE);
    expect(errorOf(htmlPage)).toEqual(INVALID_RESPONSE);
  });
});

describe('media handling', () => {
  it.each([
    ['a video whose hdurl is a video file', { ...apodVideoCurrent, date: '2026-12-13', hdurl: 'https://example.com/clip.mp4' }],
    ['a video without hdurl', { ...apodVideoCurrent, date: '2026-12-13', hdurl: undefined }],
    [
      'interactive (iframe) media with an embed URL',
      { ...apodVideoCurrent, date: '2026-12-13', media_type: 'iframe', hdurl: 'https://www.youtube.com/embed/abc' },
    ],
  ])('never uses a video, embed or page URL as the image: %s', async (_name, entry) => {
    fetchSpy.mockResolvedValue(json(entry));

    const result = await getByDate('2026-12-13');

    expect(result.data?.imageUrl).toBeNull();
    expect(result.data?.externalUrl).toBe(apodVideoCurrent.permalink); // still linkable
    expect(['video', 'other']).toContain(result.data?.mediaType);
  });

  it('keeps an image entry without hdurl, with imageUrl null (url is the page, not an image)', async () => {
    fetchSpy.mockResolvedValue(json({ ...apodImageCurrent, hdurl: '' }));

    const result = await getByDate('2026-12-13');

    expect(result.data).toMatchObject({ id: 'apod-2026-12-13', mediaType: 'image', imageUrl: null });
  });

  it('handles missing optional fields safely', async () => {
    const { explanation, credit, copyright, permalink, url, hdurl, ...minimal } = apodImageCurrent;
    void [explanation, credit, copyright, permalink, url, hdurl];
    fetchSpy.mockResolvedValue(json(minimal));

    const result = await getByDate('2026-12-13');

    expect(result.data).toEqual({
      id: 'apod-2026-12-13',
      source: 'apod',
      sourceId: '2026-12-13',
      title: 'Geminid Meteors over MAGIC Telescopes',
      summary: '',
      imageUrl: null,
      mediaType: 'image',
      publishedAt: '2026-12-13',
      sourceName: 'NASA APOD',
      externalUrl: 'https://apod.nasa.gov/apod/ap261213.html',
    });
  });
});

describe('getApodByDate', () => {
  it('requests GET /apod-basic/YYMMDD for the given date', async () => {
    fetchSpy.mockResolvedValue(json(apodImageCurrent));

    await getByDate('2026-12-13');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(requestAt(0).method).toBe('GET');
    expect(requestAt(0).url).toBe(`${NASA_APOD_BASE_URL}/261213`);
  });

  it('uses the two-digit year codes the API expects for the 1990s and 2000s', async () => {
    fetchSpy.mockImplementation(async () => json(entryOn('1999-12-31')));
    await getByDate('1999-12-31');
    fetchSpy.mockImplementation(async () => json(entryOn('2000-01-01')));
    await getByDate('2000-01-01');

    expect(requestAt(0).url).toBe(`${NASA_APOD_BASE_URL}/991231`);
    expect(requestAt(1).url).toBe(`${NASA_APOD_BASE_URL}/000101`);
  });

  it('returns the entry normalised to a DiscoveryItem', async () => {
    fetchSpy.mockResolvedValue(json(apodImageCurrent));

    const result = await getByDate('2026-12-13');

    expect(result.error).toBeUndefined();
    expect(result.data).toEqual(expectedImage);
  });

  it('rejects an entry for a different date than requested', async () => {
    fetchSpy.mockResolvedValue(json(apodVideoCurrent)); // 2026-12-06

    const result = await getByDate('2026-12-13');

    expect(result.data).toBeUndefined();
    expect(errorOf(result)).toEqual(INVALID_RESPONSE);
  });

  it.each([
    ['a list containing the entry', [apodImageCurrent]],
    ['an entry without a title', { ...apodImageCurrent, title: '' }],
    ['an entry without a date', { ...apodImageCurrent, date: undefined }],
    ['null', null],
    ['a WordPress error object', { code: 'apod_basic_not_found', message: 'APOD not found.' }],
  ])('rejects %s as an invalid response', async (_name, body) => {
    fetchSpy.mockResolvedValue(json(body));

    const result = await getByDate('2026-12-13');

    expect(result.data).toBeUndefined();
    expect(kindOf(result)).toBe('invalid-response');
  });

  it.each([
    '',
    '2026-02-30',
    '2026-12-32',
    '1995-06-15',
    '2095-01-01',
    '261213',
    '2026-12-13/../../users',
    'apod-2026-12-13',
    '2026-12-13?x=1',
  ])('rejects invalid date %p without sending a request', async (date) => {
    const result = await getByDate(date);

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(errorOf(result)).toEqual(INVALID_APOD_DATE_ERROR);
  });
});

describe('errors (shared error handling)', () => {
  const endpoints = [
    ['getRecentApod', () => getRecent(7)],
    ['getApodByDate', () => getByDate('2026-12-13')],
  ] as const;

  describe.each(endpoints)('%s', (_name, run) => {
    it.each([
      [404, { code: 'apod_basic_not_found', message: 'APOD not found.', data: { status: 404 } }, 'not-found'],
      [400, { code: 'rest_invalid_param', message: 'Invalid parameter(s): date' }, 'client'],
      [429, { code: 'too_many_requests' }, 'rate-limited'],
      [500, { code: 'internal_server_error' }, 'server'],
      [503, { code: 'unavailable' }, 'server'],
    ] as const)('propagates HTTP %i as %p and drops the response body', async (status, body, kind) => {
      fetchSpy.mockResolvedValue(json(body, status));

      const result = await run();

      expect(result.data).toBeUndefined();
      expect(errorOf(result)).toEqual({ status, data: null });
      expect(kindOf(result)).toBe(kind);
    });

    it.each([
      ['a text/plain 504', text('error code: 504', 504)],
      ['an HTML 502 page', text('<html><body>Bad Gateway</body></html>', 502, 'text/html')],
    ])('reports a non-JSON error page (%s) as a server error', async (_label, response) => {
      fetchSpy.mockResolvedValue(response);

      const result = await run();

      expect(errorOf(result)).toEqual({ status: response.status, data: null });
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
      jest.useFakeTimers({ now: NOW });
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
  const listTag = { type: APOD_TAG, id: APOD_LIST_TAG_ID };
  const dateTag = { type: APOD_TAG, id: 'apod-2026-12-13' };

  /** Endpoint names of the cached queries that the given tags would invalidate. */
  const invalidatedBy = (tags: Parameters<typeof apodApi.util.selectInvalidatedBy>[1]) =>
    apodApi.util
      .selectInvalidatedBy(store.getState(), tags)
      .map(({ endpointName }) => endpointName)
      .sort();

  /** Answers the list URL with two entries and a single-date URL with that date's entry. */
  const answerByUrl = () =>
    fetchSpy.mockImplementation(async (input) =>
      (input as Request).url.endsWith('/261213')
        ? json(apodImageCurrent)
        : json([entryOn('2026-12-13'), entryOn('2026-12-12')])
    );

  async function waitForFetchCount(count: number) {
    for (let attempt = 0; attempt < 50 && fetchSpy.mock.calls.length < count; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
    expect(fetchSpy).toHaveBeenCalledTimes(count);
  }

  it('tags the list with LIST plus each item ID, and a date query with its item ID', async () => {
    answerByUrl();
    const list = store.dispatch(apodApi.endpoints.getRecentApod.initiate({ days: 7 }));
    const single = store.dispatch(apodApi.endpoints.getApodByDate.initiate('2026-12-13'));
    await Promise.all([list, single]);

    expect(invalidatedBy([listTag])).toEqual(['getRecentApod']);
    expect(invalidatedBy([dateTag])).toEqual(['getApodByDate', 'getRecentApod']);
    expect(invalidatedBy([{ type: APOD_TAG, id: 'apod-2026-12-12' }])).toEqual(['getRecentApod']);
    expect(invalidatedBy([{ type: APOD_TAG, id: 'apod-2020-01-01' }])).toEqual([]);

    list.unsubscribe();
    single.unsubscribe();
  });

  it('still tags failed queries, so invalidation retries them', async () => {
    fetchSpy.mockImplementation(async () => json({ code: 'unavailable' }, 503));
    const list = store.dispatch(apodApi.endpoints.getRecentApod.initiate({ days: 7 }));
    const single = store.dispatch(apodApi.endpoints.getApodByDate.initiate('2026-12-13'));
    await Promise.all([list, single]);

    expect(invalidatedBy([listTag])).toEqual(['getRecentApod']);
    expect(invalidatedBy([dateTag])).toEqual(['getApodByDate']);

    list.unsubscribe();
    single.unsubscribe();
  });

  it('refetches the subscribed list when LIST is invalidated, and only the list', async () => {
    answerByUrl();
    const list = store.dispatch(apodApi.endpoints.getRecentApod.initiate({ days: 7 }));
    const single = store.dispatch(apodApi.endpoints.getApodByDate.initiate('2026-12-13'));
    await Promise.all([list, single]);
    fetchSpy.mockClear();

    store.dispatch(apodApi.util.invalidateTags([listTag]));

    await waitForFetchCount(1);
    expect(requestAt(0).url).toContain('?date_from=');
    list.unsubscribe();
    single.unsubscribe();
  });

  it('refetches both the date query and the list containing it when that date is invalidated', async () => {
    answerByUrl();
    const list = store.dispatch(apodApi.endpoints.getRecentApod.initiate({ days: 7 }));
    const single = store.dispatch(apodApi.endpoints.getApodByDate.initiate('2026-12-13'));
    await Promise.all([list, single]);
    fetchSpy.mockClear();

    store.dispatch(apodApi.util.invalidateTags([dateTag]));

    await waitForFetchCount(2);
    const urls = fetchSpy.mock.calls.map(([input]) => (input as Request).url).sort();
    expect(urls).toEqual([
      `${NASA_APOD_BASE_URL}/261213`,
      `${NASA_APOD_BASE_URL}?date_from=261207&date_to=261214&per_page=7`,
    ]);
    list.unsubscribe();
    single.unsubscribe();
  });
});
