import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

import { toAppError } from '@/services/api/app-error';
import { baseApi, fetchPreservingTimeouts, REQUEST_TIMEOUT_MS } from '@/services/api/base-api';
import { DUMMYJSON_BASE_URL, NASA_APOD_BASE_URL, SPACEFLIGHT_NEWS_BASE_URL } from '@/services/config';
import { setupStore, type AppStore } from '@/store';

// Test-only endpoint (exists only in this file's module registry): fetches the given absolute URL.
const probeApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    probe: build.mutation<unknown, string>({ query: (url) => ({ url }) }),
  }),
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/** A fetch that never answers on its own and rejects like React Native's polyfill when aborted. */
function hangLikeReactNative(): typeof fetch {
  return (input) =>
    new Promise<Response>((_resolve, reject) => {
      (input as Request).signal.addEventListener('abort', () => {
        // whatwg-fetch (RN) ignores the abort reason and always rejects with an AbortError.
        reject(new DOMException('Aborted', 'AbortError'));
      });
    });
}

/** A fetch that never answers on its own and rejects with the signal's reason (Node/browsers). */
function hangLikeNode(): typeof fetch {
  return (input) =>
    new Promise<Response>((_resolve, reject) => {
      const { signal } = input as Request;
      signal.addEventListener('abort', () => reject(signal.reason));
    });
}

let store: AppStore;
let fetchSpy: jest.SpiedFunction<typeof fetch>;
let usingFakeTimers = false;

/** Fake timers for this test only (restored in afterEach). */
function useFakeTimers() {
  jest.useFakeTimers();
  usingFakeTimers = true;
}

beforeEach(() => {
  store = setupStore();
  fetchSpy = jest.spyOn(globalThis, 'fetch');
});

afterEach(async () => {
  store.dispatch(baseApi.util.resetApiState());
  fetchSpy.mockRestore();
  if (usingFakeTimers) {
    await jest.runOnlyPendingTimersAsync(); // e.g. RTK's batched notification
    jest.useRealTimers();
    usingFakeTimers = false;
  }
  await new Promise((resolve) => setTimeout(resolve, 0));
});

const probe = (url: string) => store.dispatch(probeApi.endpoints.probe.initiate(url, { track: false }));
const errorOf = (result: Awaited<ReturnType<typeof probe>>) =>
  ('error' in result ? result.error : undefined) as FetchBaseQueryError | undefined;

describe('shared base query — timeout', () => {
  it('uses a 15 second timeout', () => {
    expect(REQUEST_TIMEOUT_MS).toBe(15_000);
  });

  it.each([
    ["React Native's fetch (AbortError)", hangLikeReactNative],
    ['a standard fetch (rejects with the TimeoutError reason)', hangLikeNode],
  ])('fails an unanswered request with TIMEOUT_ERROR after the timeout — %s', async (_name, makeFetch) => {
    useFakeTimers();
    fetchSpy.mockImplementation(makeFetch());
    let settled = false;

    const pending = probe(`${DUMMYJSON_BASE_URL}/auth/me`).then((result) => {
      settled = true;
      return result;
    });
    await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1);
    expect(settled).toBe(false); // still waiting just before the limit

    await jest.advanceTimersByTimeAsync(1);
    const error = errorOf(await pending);

    expect(error?.status).toBe('TIMEOUT_ERROR');
    expect(toAppError(error).kind).toBe('timeout');
  });

  it('keeps a real network failure as FETCH_ERROR (not a timeout)', async () => {
    fetchSpy.mockRejectedValue(new TypeError('Network request failed'));

    const error = errorOf(await probe(`${DUMMYJSON_BASE_URL}/auth/me`));

    expect(error?.status).toBe('FETCH_ERROR');
    expect(toAppError(error).kind).toBe('network');
  });

  it('returns the data of a request answered in time', async () => {
    fetchSpy.mockImplementation(async () => json({ ok: true }));

    await expect(probe(`${DUMMYJSON_BASE_URL}/test`)).resolves.toEqual({ data: { ok: true } });
  });

  it('maps HTTP and parsing failures through toAppError', async () => {
    fetchSpy.mockImplementationOnce(async () => json({ message: 'down' }, 503));
    expect(toAppError(errorOf(await probe(`${DUMMYJSON_BASE_URL}/x`))).kind).toBe('server');

    fetchSpy.mockImplementationOnce(
      async () => new Response('<html>oops</html>', { status: 200, headers: { 'Content-Type': 'application/json' } })
    );
    const parsing = errorOf(await probe(`${DUMMYJSON_BASE_URL}/x`));
    expect(parsing?.status).toBe('PARSING_ERROR');
    expect(toAppError(parsing)).toEqual({ kind: 'invalid-response', message: expect.not.stringContaining('oops') });
  });
});

describe('shared base query — absolute URLs', () => {
  it('sends requests to each configured host unchanged (no shared baseUrl)', async () => {
    const urls: string[] = [];
    fetchSpy.mockImplementation(async (input) => {
      urls.push((input as Request).url);
      return json({});
    });

    await probe(`${DUMMYJSON_BASE_URL}/auth/me`);
    await probe(`${SPACEFLIGHT_NEWS_BASE_URL}/articles/?limit=1`);
    await probe(`${NASA_APOD_BASE_URL}/261213`);

    expect(urls).toEqual([
      'https://dummyjson.com/auth/me',
      'https://api.spaceflightnewsapi.net/v4/articles/?limit=1',
      'https://science.nasa.gov/wp-json/wp/v2/apod-basic/261213',
    ]);
  });
});

describe('fetchPreservingTimeouts', () => {
  const timeoutReason = () => new DOMException('signal timed out', 'TimeoutError');

  it('turns an AbortError caused by a timeout into a TimeoutError', async () => {
    const controller = new AbortController();
    controller.abort(timeoutReason());
    fetchSpy.mockRejectedValue(new DOMException('Aborted', 'AbortError'));

    await expect(fetchPreservingTimeouts(new Request('https://dummyjson.com/x', { signal: controller.signal })))
      .rejects.toMatchObject({ name: 'TimeoutError' });
  });

  it('leaves aborts for other reasons (e.g. a cancelled request) unchanged', async () => {
    const controller = new AbortController();
    controller.abort(); // default AbortError reason
    const original = new DOMException('Aborted', 'AbortError');
    fetchSpy.mockRejectedValue(original);

    await expect(
      fetchPreservingTimeouts(new Request('https://dummyjson.com/x', { signal: controller.signal }))
    ).rejects.toBe(original);
  });

  it('leaves network errors on a non-aborted request unchanged', async () => {
    const original = new TypeError('Network request failed');
    fetchSpy.mockRejectedValue(original);

    await expect(fetchPreservingTimeouts(new Request('https://dummyjson.com/x'))).rejects.toBe(original);
  });

  it('passes responses through', async () => {
    const response = json({ ok: true });
    fetchSpy.mockResolvedValue(response);

    await expect(fetchPreservingTimeouts('https://dummyjson.com/x')).resolves.toBe(response);
  });
});
