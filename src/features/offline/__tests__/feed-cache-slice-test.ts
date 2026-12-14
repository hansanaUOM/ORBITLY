import { apodImageCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { normalizeApod, normalizeNewsArticles } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import type { FeedSource } from '@/features/offline/feed-cache';
import {
  feedCacheReducer,
  feedCacheSaved,
  selectFeedCacheEntry,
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

const initial: FeedCacheState = { news: null, apod: null };
const withNews: FeedCacheState = { news: { items: NEWS, savedAt: T1 }, apod: null };

describe('feedCache slice', () => {
  it('starts with no cached list for either source', () => {
    expect(feedCacheReducer(undefined, { type: 'unknown' })).toEqual(initial);
  });

  it('saving news does not affect APOD', () => {
    const state = feedCacheReducer({ news: null, apod: { items: APOD, savedAt: T1 } }, feedCacheSaved({ source: 'news', items: NEWS, savedAt: T2 }));
    expect(state).toEqual({ news: { items: NEWS, savedAt: T2 }, apod: { items: APOD, savedAt: T1 } });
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
    const newer: FeedCacheState = { news: { items: [NEWS[1]], savedAt: T2 }, apod: null };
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

  describe('selectors', () => {
    const state = { feedCache: { news: { items: NEWS, savedAt: T1 }, apod: null } } as RootState;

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
