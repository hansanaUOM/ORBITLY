import { apodImageCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { normalizeApod, normalizeNewsArticles } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import type { FeedSource } from '@/features/offline/feed-cache';
import {
  feedCacheHydrated,
  feedCacheReducer,
  feedCacheSaved,
  selectFeedCacheEntry,
  selectFeedCacheHydration,
  selectFeedCacheItems,
  selectFeedCacheSavedAt,
  type FeedCacheState,
} from '@/features/offline/feed-cache-slice';
import { setupStore, type RootState } from '@/store';

const NEWS: DiscoveryItem[] = normalizeNewsArticles(newsArticlesPage.results);
const APOD_ITEM = normalizeApod(apodImageCurrent);
if (!APOD_ITEM) throw new Error('fixture did not normalise');
const APOD: DiscoveryItem[] = [APOD_ITEM];
const T1 = '2026-12-14T10:00:00.000Z';
const T2 = '2026-12-14T11:00:00.000Z';

// T33: hydration status per source; T32 behaviour is unchanged by it.
const PENDING: FeedCacheState['hydration'] = { news: 'pending', apod: 'pending' };
const initial: FeedCacheState = { news: null, apod: null, hydration: PENDING };
const withNews: FeedCacheState = { news: { items: NEWS, savedAt: T1 }, apod: null, hydration: PENDING };

describe('feedCache slice', () => {
  it('starts with no cached list and hydration pending for both sources', () => {
    expect(feedCacheReducer(undefined, { type: 'unknown' })).toEqual(initial);
  });

  it('saving news does not affect APOD', () => {
    const state = feedCacheReducer(
      { news: null, apod: { items: APOD, savedAt: T1 }, hydration: PENDING },
      feedCacheSaved({ source: 'news', items: NEWS, savedAt: T2 })
    );
    expect(state).toEqual({ news: { items: NEWS, savedAt: T2 }, apod: { items: APOD, savedAt: T1 }, hydration: PENDING });
  });

  it('saving APOD does not affect news', () => {
    const state = feedCacheReducer(withNews, feedCacheSaved({ source: 'apod', items: APOD, savedAt: T2 }));
    expect(state.news).toBe(withNews.news);
    expect(state.apod).toEqual({ items: APOD, savedAt: T2 });
  });

  it('a newer save replaces the entry of its source', () => {
    const state = feedCacheReducer(withNews, feedCacheSaved({ source: 'news', items: [NEWS[1]], savedAt: T2 }));
    expect(state.news).toEqual({ items: [NEWS[1]], savedAt: T2 });
  });

  it('ignores a save older than the entry already held', () => {
    const newer: FeedCacheState = { news: { items: [NEWS[1]], savedAt: T2 }, apod: null, hydration: PENDING };
    expect(feedCacheReducer(newer, feedCacheSaved({ source: 'news', items: NEWS, savedAt: T1 }))).toBe(newer);
  });

  it.each([
    ['an empty list', { source: 'news', items: [], savedAt: T2 }],
    ['items that are not a list', { source: 'news', items: null, savedAt: T2 }],
    ['an item of the other source', { source: 'news', items: [NEWS[0], APOD[0]], savedAt: T2 }],
    ['a null item', { source: 'news', items: [null], savedAt: T2 }],
    ['an invalid timestamp', { source: 'news', items: NEWS, savedAt: 'now' }],
    ['an unknown source', { source: 'planets', items: NEWS, savedAt: T2 }],
  ])('ignores an update with %s', (_label, payload) => {
    const action = feedCacheSaved(payload as unknown as Parameters<typeof feedCacheSaved>[0]);
    expect(feedCacheReducer(withNews, action)).toBe(withNews);
  });

  describe('feedCacheHydrated (T33)', () => {
    it('stores a hydrated entry and marks only that source loaded', () => {
      const state = feedCacheReducer(initial, feedCacheHydrated({ source: 'news', status: 'loaded', entry: { items: NEWS, savedAt: T1 } }));
      expect(state).toEqual({ news: { items: NEWS, savedAt: T1 }, apod: null, hydration: { news: 'loaded', apod: 'pending' } });
    });

    it('marks a source loaded without an entry when nothing (valid) was stored', () => {
      const state = feedCacheReducer(initial, feedCacheHydrated({ source: 'apod', status: 'loaded', entry: null }));
      expect(state).toEqual({ news: null, apod: null, hydration: { news: 'pending', apod: 'loaded' } });
    });

    it('a failed read marks the source failed and never clears an entry', () => {
      const state = feedCacheReducer(withNews, feedCacheHydrated({ source: 'news', status: 'failed' }));
      expect(state.news).toBe(withNews.news);
      expect(state.hydration).toEqual({ news: 'failed', apod: 'pending' });
    });

    it('a late read never replaces a newer list saved this session', () => {
      const saved: FeedCacheState = { news: { items: [NEWS[1]], savedAt: T2 }, apod: null, hydration: PENDING };
      const state = feedCacheReducer(saved, feedCacheHydrated({ source: 'news', status: 'loaded', entry: { items: NEWS, savedAt: T1 } }));
      expect(state.news).toBe(saved.news);
      expect(state.hydration.news).toBe('loaded');
    });

    it('a missing record keeps a list saved this session', () => {
      const state = feedCacheReducer(withNews, feedCacheHydrated({ source: 'news', status: 'loaded', entry: null }));
      expect(state.news).toBe(withNews.news);
    });

    it.each([
      ['an empty list', { items: [], savedAt: T1 }],
      ['items of the other source', { items: APOD, savedAt: T1 }],
      ['an invalid timestamp', { items: NEWS, savedAt: 'yesterday' }],
    ])('ignores a hydrated entry with %s (status still recorded)', (_label, entry) => {
      const state = feedCacheReducer(initial, feedCacheHydrated({ source: 'news', status: 'loaded', entry }));
      expect(state.news).toBeNull();
      expect(state.hydration.news).toBe('loaded');
    });

    it('ignores an unknown source', () => {
      const action = feedCacheHydrated({ source: 'planets', status: 'failed' } as unknown as Parameters<typeof feedCacheHydrated>[0]);
      expect(feedCacheReducer(initial, action)).toBe(initial);
    });
  });

  describe('selectors', () => {
    const state = {
      feedCache: { news: { items: NEWS, savedAt: T1 }, apod: null, hydration: { news: 'loaded', apod: 'failed' } },
    } as RootState;

    it('return the hydration status of each source', () => {
      expect(selectFeedCacheHydration(state, 'news')).toBe('loaded');
      expect(selectFeedCacheHydration(state, 'apod')).toBe('failed');
    });

    it('return the entry, items and savedAt of each source', () => {
      expect(selectFeedCacheEntry(state, 'news')).toEqual({ items: NEWS, savedAt: T1 });
      expect(selectFeedCacheItems(state, 'news')).toBe(NEWS);
      expect(selectFeedCacheSavedAt(state, 'news')).toBe(T1);
    });

    it('return empty values for a source without a cache (stable empty array)', () => {
      expect(selectFeedCacheEntry(state, 'apod')).toBeNull();
      expect(selectFeedCacheItems(state, 'apod')).toEqual([]);
      expect(selectFeedCacheItems(state, 'apod')).toBe(selectFeedCacheItems(state, 'apod'));
      expect(selectFeedCacheSavedAt(state, 'apod')).toBeNull();
    });

    it('work on the real store', () => {
      const store = setupStore();
      for (const source of ['news', 'apod'] as FeedSource[]) {
        expect(selectFeedCacheEntry(store.getState(), source)).toBeNull();
      }
      store.dispatch(feedCacheSaved({ source: 'apod', items: APOD, savedAt: T1 }));
      expect(selectFeedCacheItems(store.getState(), 'apod')).toEqual(APOD);
      expect(selectFeedCacheEntry(store.getState(), 'news')).toBeNull();
    });
  });
});
