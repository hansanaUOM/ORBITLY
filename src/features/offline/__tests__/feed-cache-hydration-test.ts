import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { restoreSession } from '@/features/auth/session-restore';
import { SESSION_STORAGE_KEY } from '@/features/auth/session-storage';
import { apodImageCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { normalizeApod, normalizeNewsArticles } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { feedCacheStorageKey, saveFeedCache, type FeedSource } from '@/features/offline/feed-cache';
import {
  feedCacheSaved,
  selectFeedCacheEntry,
  selectFeedCacheHydration,
} from '@/features/offline/feed-cache-slice';
import { baseApi } from '@/services/api/base-api';
import { setupStore, type AppStore } from '@/store';
import { storeInitialised } from '@/store/actions';
import { resetSecureStoreMock, type SecureStoreMock } from '@/test-utils/secure-store-mock';

// T33 launch hydration on real stores: only AsyncStorage (official in-memory mock) and SecureStore
// (shared mock) are stand-ins.
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
const secureStore = SecureStore as unknown as SecureStoreMock;
const storage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

const NEWS: DiscoveryItem[] = normalizeNewsArticles(newsArticlesPage.results);
const APOD_ITEM = normalizeApod(apodImageCurrent);
if (!APOD_ITEM) throw new Error('fixture did not normalise');
const APOD: DiscoveryItem[] = [APOD_ITEM];
const T1 = Date.parse('2026-12-14T10:00:00.000Z');
const T1_ISO = '2026-12-14T10:00:00.000Z';

const stores: AppStore[] = [];
function newStore() {
  const store = setupStore();
  stores.push(store);
  return store;
}

/** Lets the hydration reads (promise-based mock) and their dispatches finish. */
async function settle() {
  for (let i = 0; i < 10; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

/** Holds the read of one source's key until released; other keys read normally. */
function holdRead(source: FeedSource) {
  let release: (value: string | null) => void = () => undefined;
  const original = storage.getItem.getMockImplementation();
  storage.getItem.mockImplementation((key, ...rest) => {
    if (key === feedCacheStorageKey(source)) {
      return new Promise((resolve) => {
        release = resolve;
      });
    }
    return original ? original(key, ...rest) : Promise.resolve(null);
  });
  return (value: string | null) => release(value);
}

const feedReads = () =>
  storage.getItem.mock.calls.filter(([key]) => key === feedCacheStorageKey('news') || key === feedCacheStorageKey('apod'));

let original: ReturnType<typeof storage.getItem.getMockImplementation>;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  original = storage.getItem.getMockImplementation();
  resetSecureStoreMock(secureStore);
});

afterEach(async () => {
  if (original) storage.getItem.mockImplementation(original);
  stores.splice(0).forEach((store) => store.dispatch(baseApi.util.resetApiState()));
  await new Promise((resolve) => setTimeout(resolve, 0));
});

describe('feed cache hydration at store start', () => {
  it('starts pending, then loads both saved lists into Redux', async () => {
    await saveFeedCache('news', NEWS, T1);
    await saveFeedCache('apod', APOD, T1);
    const store = newStore();
    expect(selectFeedCacheHydration(store.getState(), 'news')).toBe('pending');
    expect(selectFeedCacheHydration(store.getState(), 'apod')).toBe('pending');

    await settle();
    expect(store.getState().feedCache).toEqual({
      news: { items: NEWS, savedAt: T1_ISO },
      apod: { items: APOD, savedAt: T1_ISO },
      hydration: { news: 'loaded', apod: 'loaded' },
    });
  });

  it('hydrates each source independently (only news saved)', async () => {
    await saveFeedCache('news', NEWS, T1);
    const store = newStore();
    await settle();

    expect(selectFeedCacheEntry(store.getState(), 'news')).toEqual({ items: NEWS, savedAt: T1_ISO });
    expect(selectFeedCacheEntry(store.getState(), 'apod')).toBeNull();
    expect(store.getState().feedCache.hydration).toEqual({ news: 'loaded', apod: 'loaded' });
  });

  it('a missing cache is loaded as "no saved list"', async () => {
    const store = newStore();
    await settle();
    expect(store.getState().feedCache).toEqual({ news: null, apod: null, hydration: { news: 'loaded', apod: 'loaded' } });
  });

  it('corrupt or invalid records are treated as no saved list and left in storage', async () => {
    await AsyncStorage.setItem(feedCacheStorageKey('news'), '{"version":1,"items":[');
    await AsyncStorage.setItem(feedCacheStorageKey('apod'), JSON.stringify({ version: 9, source: 'apod', savedAt: T1_ISO, items: APOD }));
    const store = newStore();
    await settle();

    expect(store.getState().feedCache).toEqual({ news: null, apod: null, hydration: { news: 'loaded', apod: 'loaded' } });
    expect(storage.removeItem).not.toHaveBeenCalled();
  });

  it('a storage read failure marks only that source failed and the other still hydrates', async () => {
    await saveFeedCache('apod', APOD, T1);
    storage.getItem.mockImplementation((key) =>
      key === feedCacheStorageKey('news') ? Promise.reject(new Error('storage unavailable')) : (original ? original(key) : Promise.resolve(null))
    );
    const store = newStore();
    await settle();

    expect(store.getState().feedCache).toEqual({
      news: null,
      apod: { items: APOD, savedAt: T1_ISO },
      hydration: { news: 'failed', apod: 'loaded' },
    });
  });

  it('a slow read of one source does not delay the other', async () => {
    await saveFeedCache('news', NEWS, T1);
    await saveFeedCache('apod', APOD, T1);
    const releaseNews = holdRead('news');
    const store = newStore();
    await settle();

    expect(selectFeedCacheHydration(store.getState(), 'news')).toBe('pending');
    expect(selectFeedCacheEntry(store.getState(), 'apod')).toEqual({ items: APOD, savedAt: T1_ISO });

    releaseNews(null);
    await settle();
    expect(selectFeedCacheHydration(store.getState(), 'news')).toBe('loaded');
  });

  it('a late read never replaces a newer list saved this session', async () => {
    await saveFeedCache('news', NEWS, T1);
    const stored = await AsyncStorage.getItem(feedCacheStorageKey('news'));
    const releaseNews = holdRead('news');
    const store = newStore();
    await settle();

    // A live request succeeds and is saved (T32) before the launch read finishes.
    const newer = { source: 'news' as const, items: [NEWS[1]], savedAt: '2026-12-14T12:00:00.000Z' };
    store.dispatch(feedCacheSaved(newer));
    releaseNews(stored); // the old record arrives late
    await settle();

    expect(selectFeedCacheEntry(store.getState(), 'news')).toEqual({ items: [NEWS[1]], savedAt: newer.savedAt });
    expect(selectFeedCacheHydration(store.getState(), 'news')).toBe('loaded');
  });

  it('only reads: nothing is written or removed', async () => {
    await saveFeedCache('news', NEWS, T1);
    jest.clearAllMocks();
    newStore();
    await settle();

    expect(storage.setItem).not.toHaveBeenCalled();
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(storage.multiSet).not.toHaveBeenCalled();
  });

  it('reads each source exactly once per store, even if the start action is dispatched again', async () => {
    const store = newStore();
    await settle();
    expect(feedReads()).toHaveLength(2);

    store.dispatch(storeInitialised());
    await settle();
    expect(feedReads()).toHaveLength(2);

    newStore(); // another store (e.g. another test) hydrates itself once
    await settle();
    expect(feedReads()).toHaveLength(4);
  });

  it('does not block session restoration (restore finishes while the feed read is still pending)', async () => {
    secureStore.__entries.set(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        accessToken: 'access',
        refreshToken: 'refresh',
        user: { id: 1, username: 'emilys', firstName: 'Emily', lastName: 'Johnson', email: 'e@x.com', image: '' },
      })
    );
    holdRead('news');
    holdRead('apod');
    const store = newStore();

    const restored = await store.dispatch(restoreSession());
    expect(restoreSession.fulfilled.match(restored)).toBe(true);
    expect(store.getState().auth.status).toBe('signedIn');
    expect(store.getState().feedCache.hydration).toEqual({ news: 'pending', apod: 'pending' });
  });
});
