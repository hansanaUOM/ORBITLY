import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Provider } from 'react-redux';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { apodImageCurrent, apodVideoCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { apodApi } from '@/features/discovery/api/apod-api';
import { newsApi } from '@/features/discovery/api/news-api';
import {
  selectLocalDiscoveryMatch,
  selectLocalLookupPending,
  useDiscoveryItem,
} from '@/features/discovery/hooks/use-discovery-item';
import { normalizeApod, normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { favouritesStorageKey } from '@/features/favourites/favourites-storage';
import { feedCacheStorageKey, saveFeedCache } from '@/features/offline/feed-cache';
import { connectivityChanged } from '@/features/offline/connectivity-slice';
import { baseApi } from '@/services/api/base-api';
import { NASA_APOD_BASE_URL, SPACEFLIGHT_NEWS_BASE_URL } from '@/services/config';
import { setupStore, type AppStore } from '@/store';
import { interceptNextRead } from '@/test-utils/async-storage';
import { isApodListUrl, isNewsListUrl, jsonResponse } from '@/test-utils/home-fetch';

/*
 * T34: the Details resolver's local sources (RTK Query cache → feed cache → favourites) and its
 * offline behaviour, on real stores whose feed cache and favourites hydrate from AsyncStorage
 * (official in-memory mock). Only `fetch` is stubbed.
 */
const asItem = (item: DiscoveryItem | null): DiscoveryItem => {
  if (!item) throw new Error('fixture did not normalise');
  return item;
};
const [article41423, article41422] = newsArticlesPage.results;
const NEWS = asItem(normalizeNewsArticle(article41423)); // news-41423
const OTHER_NEWS = asItem(normalizeNewsArticle(article41422)); // news-41422
const APOD = asItem(normalizeApod(apodImageCurrent)); // apod-2026-12-13
const APOD_VIDEO = asItem(normalizeApod(apodVideoCurrent)); // apod-2026-12-06
const SAVED_AT = Date.parse('2026-12-13T08:15:00.000Z');
const ARTICLE_URL = `${SPACEFLIGHT_NEWS_BASE_URL}/articles/41423/`;
const EMILY: AuthUser = { id: 1, username: 'emilys', firstName: 'Emily', lastName: 'Johnson', email: 'e@x.com', image: '' };
const MICHAEL: AuthUser = { id: 2, username: 'michaelw', firstName: 'Michael', lastName: 'Williams', email: 'm@x.com', image: '' };

const storage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;
let store: AppStore;
let fetchSpy: jest.SpiedFunction<typeof fetch>;
let unmounts: (() => Promise<void>)[] = [];

const requestedUrls = () => fetchSpy.mock.calls.map(([input]) => (input as Request).url);
const saveFavourites = (user: AuthUser, items: DiscoveryItem[]) =>
  AsyncStorage.setItem(
    favouritesStorageKey(user.id),
    JSON.stringify(items.map((item) => ({ item, savedAt: '2026-12-14T08:00:00.000Z' })))
  );

/** A signed-in launch: the feed cache and Emily's favourites hydrate from storage. */
async function launch({ user = EMILY, waitForHydration = true }: { user?: AuthUser | null; waitForHydration?: boolean } = {}) {
  store = user ? setupStore({ auth: { status: 'signedIn', user } }) : setupStore();
  if (waitForHydration) {
    await waitFor(() => {
      expect(selectLocalLookupPending(store.getState(), 'news')).toBe(false);
      expect(selectLocalLookupPending(store.getState(), 'apod')).toBe(false);
    });
  }
}

function wrapper({ children }: { children: ReactNode }) {
  return <Provider store={store}>{children}</Provider>;
}
async function resolve(id: string) {
  const rendered = await renderHook((props: { id: string }) => useDiscoveryItem(props.id), { wrapper, initialProps: { id } });
  unmounts.push(rendered.unmount);
  return rendered;
}
const goOffline = () => store.dispatch(connectivityChanged(false));

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  fetchSpy = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));
});

afterEach(async () => {
  for (const unmount of unmounts.splice(0)) await unmount();
  await act(async () => {
    store.dispatch(baseApi.util.resetApiState());
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  fetchSpy.mockRestore();
});

describe('local source priority (selectLocalDiscoveryMatch)', () => {
  // The same ID in every source, each with a different title, so the winner is visible.
  const version = (title: string): DiscoveryItem => ({ ...NEWS, title });
  const parsed = { source: 'news', sourceId: '41423' } as const;

  async function launchWithEverySource() {
    await saveFeedCache('news', [version('From the feed cache')], SAVED_AT);
    await saveFavourites(EMILY, [version('From favourites')]);
    await launch();
  }
  const upsertList = (item: DiscoveryItem) =>
    store.dispatch(newsApi.util.upsertQueryData('getNewsArticles', { limit: 20 }, [item]));
  const upsertItem = (item: DiscoveryItem) => store.dispatch(newsApi.util.upsertQueryData('getNewsArticle', '41423', item));

  it('1. an RTK Query cached list wins over everything else', async () => {
    await launchWithEverySource();
    await upsertItem(version('From the item query'));
    await upsertList(version('From a cached list'));
    expect(selectLocalDiscoveryMatch(store.getState(), parsed)).toEqual({
      item: version('From a cached list'),
      source: 'list-cache',
    });
  });

  it('1b. the item’s own cached query result comes next (still RTK Query’s memory)', async () => {
    await launchWithEverySource();
    await upsertItem(version('From the item query'));
    expect(selectLocalDiscoveryMatch(store.getState(), parsed)?.source).toBe('item-cache');
  });

  it('2. then the persistent feed cache', async () => {
    await launchWithEverySource();
    expect(selectLocalDiscoveryMatch(store.getState(), parsed)).toEqual({
      item: version('From the feed cache'),
      source: 'feed-cache',
    });
  });

  it('3. then the signed-in user’s favourites', async () => {
    await saveFavourites(EMILY, [version('From favourites')]);
    await launch();
    expect(selectLocalDiscoveryMatch(store.getState(), parsed)).toEqual({
      item: version('From favourites'),
      source: 'favourites',
    });
  });

  it('ignores favourites that don’t belong to the signed-in user (owner mismatch or not loaded)', async () => {
    await saveFavourites(EMILY, [version('From favourites')]);
    await launch();
    const emilysState = store.getState();
    expect(selectLocalDiscoveryMatch(emilysState, parsed)?.source).toBe('favourites');

    // The slice already resets on a user change; the resolver must not rely on that alone.
    const michaelSignedIn = { ...emilysState, auth: { status: 'signedIn' as const, user: MICHAEL } };
    expect(selectLocalDiscoveryMatch(michaelSignedIn, parsed)).toBeUndefined();
    const notLoaded = { ...emilysState, favourites: { ...emilysState.favourites, hydrated: false } };
    expect(selectLocalDiscoveryMatch(notLoaded, parsed)).toBeUndefined();
    expect(selectLocalLookupPending(notLoaded, 'news')).toBe(true);
  });

  it('only matches the exact ID of the right source', async () => {
    await saveFeedCache('news', [OTHER_NEWS], SAVED_AT);
    await saveFavourites(EMILY, [APOD]);
    await launch();
    expect(selectLocalDiscoveryMatch(store.getState(), parsed)).toBeUndefined();
    expect(selectLocalDiscoveryMatch(store.getState(), { source: 'apod', sourceId: '2026-12-13' })?.item).toEqual(APOD);
  });

  it('reading never changes storage or the saved data', async () => {
    await launchWithEverySource();
    const before = store.getState();
    jest.clearAllMocks();
    goOffline();
    await resolve('news-41423');
    await resolve('apod-2026-12-13');
    await resolve('news-99999');

    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(store.getState().feedCache).toBe(before.feedCache);
    expect(store.getState().favourites).toBe(before.favourites);
  });
});

describe('offline (isOnline === false)', () => {
  it.each([
    ['a news item from the feed cache', 'news-41423', 'feed-cache'],
    ['an APOD from the feed cache', 'apod-2026-12-13', 'feed-cache'],
  ])('opens %s without any request', async (_label, id, source) => {
    await saveFeedCache('news', [NEWS], SAVED_AT);
    await saveFeedCache('apod', [APOD], SAVED_AT);
    await launch();
    goOffline();

    const { result } = await resolve(id);
    expect(result.current).toMatchObject({ status: 'ready', origin: 'cache', source });
    expect(result.current.status === 'ready' && result.current.item.id).toBe(id);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each([
    ['a favourite-only news item', NEWS],
    ['a favourite-only APOD video (still frame kept)', APOD_VIDEO],
  ])('opens %s from the saved snapshot, without any request', async (_label, item) => {
    await saveFavourites(EMILY, [item]);
    await launch();
    goOffline();

    const { result } = await resolve(item.id);
    expect(result.current).toEqual({ status: 'ready', item, origin: 'cache', source: 'favourites' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('says "not available offline" at once for an item no local source has (no request)', async () => {
    await saveFeedCache('news', [OTHER_NEWS], SAVED_AT);
    await launch();
    goOffline();

    const { result } = await resolve('news-41423');
    expect(result.current).toEqual({ status: 'not-found', reason: 'offline' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('keeps malformed IDs as invalid (not "offline"), without a request', async () => {
    await launch();
    goOffline();
    const { result } = await resolve('news-abc');
    expect(result.current).toEqual({ status: 'not-found', reason: 'invalid-id' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('uses the item’s own cached query result offline without a new request', async () => {
    await launch();
    await store.dispatch(newsApi.util.upsertQueryData('getNewsArticle', '41423', NEWS));
    goOffline();

    const { result } = await resolve('news-41423');
    expect(result.current).toEqual({ status: 'ready', item: NEWS, origin: 'request', source: 'item-cache' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('waits (loading) while the feed cache is still being read, then shows the saved item', async () => {
    await saveFeedCache('apod', [APOD], SAVED_AT);
    const stored = await AsyncStorage.getItem(feedCacheStorageKey('apod'));
    let release: (value: string | null) => void = () => undefined;
    interceptNextRead(feedCacheStorageKey('apod'), () => new Promise((resolve) => (release = resolve)));
    await launch({ waitForHydration: false });
    goOffline();

    const { result } = await resolve('apod-2026-12-13');
    expect(result.current).toEqual({ status: 'loading' });

    await act(async () => release(stored));
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', source: 'feed-cache' }));
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('waits (loading) while the favourites are still being read, then shows the favourite', async () => {
    await saveFavourites(EMILY, [NEWS]);
    const stored = await AsyncStorage.getItem(favouritesStorageKey(EMILY.id));
    let release: (value: string | null) => void = () => undefined;
    interceptNextRead(favouritesStorageKey(EMILY.id), () => new Promise((resolve) => (release = resolve)));
    await launch({ waitForHydration: false });
    goOffline();

    const { result } = await resolve('news-41423');
    expect(result.current).toEqual({ status: 'loading' });

    await act(async () => release(stored));
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', source: 'favourites' }));
  });

  it('never answers from the previous user’s favourites while the next user’s load', async () => {
    await saveFavourites(EMILY, [NEWS]);
    await launch();
    goOffline();
    const { result } = await resolve('news-41423');
    expect(result.current).toMatchObject({ status: 'ready', source: 'favourites' });

    let release: (value: string | null) => void = () => undefined;
    interceptNextRead(favouritesStorageKey(MICHAEL.id), () => new Promise((resolve) => (release = resolve)));
    await act(async () => {
      store.dispatch(signedOut());
      store.dispatch(signedIn(MICHAEL));
    });
    expect(result.current).toEqual({ status: 'loading' }); // not Emily's item, not "not available" yet

    await act(async () => release(null)); // Michael has no favourites
    await waitFor(() => expect(result.current).toEqual({ status: 'not-found', reason: 'offline' }));
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('when connectivity returns, a missing item is requested and shown', async () => {
    fetchSpy.mockImplementation(async (input) => {
      if ((input as Request).url === ARTICLE_URL) return jsonResponse(article41423);
      throw new TypeError('Network request failed');
    });
    await launch();
    goOffline();
    const { result } = await resolve('news-41423');
    expect(result.current).toEqual({ status: 'not-found', reason: 'offline' });

    await act(async () => {
      store.dispatch(connectivityChanged(true));
    });
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', item: NEWS, origin: 'request' }));
    // The item once, plus T35's one refresh of each Home list (this was a real reconnection).
    expect(requestedUrls().filter((url) => url === ARTICLE_URL)).toHaveLength(1);
    expect(requestedUrls().filter(isNewsListUrl)).toHaveLength(1);
    expect(requestedUrls().filter(isApodListUrl)).toHaveLength(1);
    expect(requestedUrls()).toHaveLength(3);
  });
});

describe('online and unknown connectivity', () => {
  it('unknown (null) is not offline: an item that isn’t stored is requested', async () => {
    await launch();
    expect(store.getState().connectivity.isOnline).toBeNull();
    const { result } = await resolve('news-41423');

    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(requestedUrls()).toEqual([ARTICLE_URL]);
    expect(result.current).not.toMatchObject({ reason: 'offline' });
  });

  it('online: an item absent from local sources is fetched', async () => {
    fetchSpy.mockResolvedValue(jsonResponse(apodImageCurrent));
    await launch();
    store.dispatch(connectivityChanged(true));

    const { result } = await resolve('apod-2026-12-13');
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', item: APOD, origin: 'request' }));
    expect(requestedUrls()).toEqual([`${NASA_APOD_BASE_URL}/261213`]);
  });

  it('online: a failed request keeps the existing retryable error (never "not available offline")', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ detail: 'down' }, 503));
    await launch();
    store.dispatch(connectivityChanged(true));

    const { result } = await resolve('news-41423');
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current).toMatchObject({ status: 'error', error: { kind: 'server' } });
  });

  it('online: a 404 is still "missing"', async () => {
    fetchSpy.mockResolvedValue(jsonResponse({ detail: 'No Article matches the given query.' }, 404));
    await launch();
    store.dispatch(connectivityChanged(true));

    const { result } = await resolve('news-41423');
    await waitFor(() => expect(result.current).toEqual({ status: 'not-found', reason: 'missing' }));
  });

  it('online: a locally available item is used without a request, even if the network would fail', async () => {
    await saveFavourites(EMILY, [APOD_VIDEO]);
    await launch();
    store.dispatch(connectivityChanged(true));

    const { result } = await resolve(APOD_VIDEO.id);
    expect(result.current).toMatchObject({ status: 'ready', item: APOD_VIDEO, source: 'favourites' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('a local item stays shown after a later list refresh fails', async () => {
    await saveFeedCache('news', [NEWS], SAVED_AT);
    await launch();
    store.dispatch(connectivityChanged(true));
    const { result } = await resolve('news-41423');
    expect(result.current).toMatchObject({ status: 'ready', source: 'feed-cache' });

    await act(async () => {
      await store.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: 20 }, { subscribe: false }));
    }); // fails (network), and must not clear anything
    expect(result.current).toMatchObject({ status: 'ready', item: NEWS, source: 'feed-cache' });
  });

  it('an APOD list in RTK Query’s cache answers the APOD route', async () => {
    await launch();
    await store.dispatch(apodApi.util.upsertQueryData('getRecentApod', { days: 3 }, [APOD]));
    goOffline();
    const { result } = await resolve('apod-2026-12-13');
    expect(result.current).toEqual({ status: 'ready', item: APOD, origin: 'cache', source: 'list-cache' });
  });
});
