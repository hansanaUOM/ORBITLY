import { baseApi } from '@/services/api/base-api';
import { setupStore as setupAppStore, type AppStore } from '@/store';

// A test-only endpoint injected into the shared API (endpoints are injected per module, so this
// exists only inside this test file). It lets us prove the RTK Query reducer + middleware are wired.
const testApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getPing: build.query<{ ok: boolean }, void>({
      query: () => 'https://example.test/ping',
    }),
  }),
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('store', () => {
  let fetchSpy: jest.SpiedFunction<typeof fetch>;
  const createdStores: AppStore[] = [];
  // Every store made in a test is reset afterwards: `resetApiState` clears RTK Query's pending
  // cache-expiry timers (keepUnusedDataFor), which would otherwise fire after Jest tears down.
  const setupStore = (...args: Parameters<typeof setupAppStore>): AppStore => {
    const store = setupAppStore(...args);
    createdStores.push(store);
    return store;
  };

  beforeEach(() => {
    fetchSpy = jest.spyOn(globalThis, 'fetch');
  });

  afterEach(async () => {
    createdStores.splice(0).forEach((store) => store.dispatch(baseApi.util.resetApiState()));
    // RTK's default autoBatchEnhancer notifies subscribers via requestAnimationFrame, which React
    // Native's Jest setup implements as setTimeout(0). Let that tick run before Jest tears down.
    await new Promise((resolve) => setTimeout(resolve, 0));
    fetchSpy.mockRestore();
  });

  it('initialises with the RTK Query slice under the "api" key, an empty cache and the auth slice', () => {
    const store = setupStore();
    const state = store.getState();

    expect(Object.keys(state)).toEqual(['api', 'auth', 'favourites', 'connectivity', 'feedCache']);
    // T32: no feed cache in memory until a list is saved or read back from storage.
    expect(state.feedCache).toEqual({ news: null, apod: null, hydration: { news: 'pending', apod: 'pending' } }); // T33: read at launch (async)
    // T30: connectivity is unknown until NetInfo reports.
    expect(state.connectivity).toEqual({ isOnline: null });
    // T27: no user yet, so no favourites loaded (and nothing to persist).
    expect(state.favourites).toEqual({
      userId: null,
      hydrated: false,
      persistable: true,
      hydrationRequestId: 0,
      entries: {},
    });
    expect(state.auth).toEqual({ status: 'restoring', user: null }); // T15: the saved session is checked at launch
    expect(baseApi.reducerPath).toBe('api');
    expect(state.api.queries).toEqual({});
    expect(state.api.mutations).toEqual({});
  });

  it('creates independent stores so tests do not share state', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ ok: true }));
    const first = setupStore();
    const second = setupStore();

    await first.dispatch(testApi.endpoints.getPing.initiate());

    expect(testApi.endpoints.getPing.select()(first.getState()).data).toEqual({ ok: true });
    expect(testApi.endpoints.getPing.select()(second.getState()).isUninitialized).toBe(true);
  });

  it('runs injected queries through the RTK Query middleware and caches the result', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ ok: true }));
    const store = setupStore();

    const result = await store.dispatch(testApi.endpoints.getPing.initiate());

    expect(result.data).toEqual({ ok: true });
    // Absolute endpoint URLs are used unchanged (the base query has no baseUrl by design).
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const request = fetchSpy.mock.calls[0][0] as Request;
    expect(request.url).toBe('https://example.test/ping');

    const cached = testApi.endpoints.getPing.select()(store.getState());
    expect(cached.isSuccess).toBe(true);
    expect(cached.data).toEqual({ ok: true });

    // A second subscriber is served from the cache without another network request.
    await store.dispatch(testApi.endpoints.getPing.initiate());
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('stores failed requests as errors without throwing', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ message: 'Service unavailable' }, 503));
    const store = setupStore();

    const result = await store.dispatch(testApi.endpoints.getPing.initiate());

    expect(result.isError).toBe(true);
    expect(result.error).toMatchObject({ status: 503 });
    expect(testApi.endpoints.getPing.select()(store.getState()).isError).toBe(true);
  });

  it('accepts preloaded state', () => {
    const initial = setupStore().getState();
    const store = setupStore({ api: initial.api });

    expect(store.getState().api).toEqual(initial.api);
  });
});
