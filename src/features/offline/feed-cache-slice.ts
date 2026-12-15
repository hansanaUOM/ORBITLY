import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { DiscoveryItem } from '@/features/discovery/types';
import { isFeedCacheTimestamp, isFeedSource, type FeedSource } from '@/features/offline/feed-cache';
import type { RootState } from '@/store';

/**
 * In-memory copy of the persisted feed caches, one independent entry per source. Entries come from
 * successful storage writes (T32) or the one-time launch hydration (T33), and Home falls back to
 * them (`useDiscoveryFeed`). No storage or network work happens here.
 */
export type FeedCacheEntry = {
  /** Never empty. */
  items: DiscoveryItem[];
  /** When the list was saved (ISO 8601). */
  savedAt: string;
};

/**
 * Launch hydration per source (T33):
 * - `pending`: the stored record hasn't been read yet (the entry may still appear);
 * - `loaded`: read; the entry is the stored list, or `null` if none was stored / it was invalid;
 * - `failed`: storage couldn't be read; only lists saved this session can appear.
 */
export type FeedCacheHydration = 'pending' | 'loaded' | 'failed';

export type FeedCacheState = Record<FeedSource, FeedCacheEntry | null> & {
  hydration: Record<FeedSource, FeedCacheHydration>;
};

const initialState: FeedCacheState = {
  news: null,
  apod: null,
  hydration: { news: 'pending', apod: 'pending' },
};

export type FeedCacheSavedPayload = FeedCacheEntry & { source: FeedSource };

export type FeedCacheHydratedPayload =
  | { source: FeedSource; status: 'loaded'; entry: FeedCacheEntry | null }
  | { source: FeedSource; status: 'failed' };

/**
 * A defensive check: payloads come from validated storage writes, but a bad dispatch must never
 * replace a good entry. Requires a known source, a valid timestamp and a non-empty list of items of
 * that source.
 */
function isValidPayload(payload: FeedCacheSavedPayload): boolean {
  const { source, items, savedAt } = payload;
  return (
    isFeedSource(source) &&
    isFeedCacheTimestamp(savedAt) &&
    Array.isArray(items) &&
    items.length > 0 &&
    items.every((item) => typeof item === 'object' && item !== null && item.source === source)
  );
}

const feedCacheSlice = createSlice({
  name: 'feedCache',
  initialState,
  reducers: {
    /** A list was written to storage. Ignored if invalid or older than the entry already held. */
    feedCacheSaved(state, action: PayloadAction<FeedCacheSavedPayload>) {
      if (!isValidPayload(action.payload)) return;
      const { source, items, savedAt } = action.payload;
      const current = state[source];
      if (current && Date.parse(savedAt) < Date.parse(current.savedAt)) return;
      state[source] = { items, savedAt };
    },
    /**
     * The stored record of a source was read at launch. The entry is taken only if it is valid and
     * newer than one already held, so a late read never replaces a list saved this session. A
     * failed read never clears anything.
     */
    feedCacheHydrated(state, action: PayloadAction<FeedCacheHydratedPayload>) {
      const { payload } = action;
      if (!isFeedSource(payload.source)) return;
      const { source } = payload;
      if (payload.status === 'failed') {
        state.hydration[source] = 'failed';
        return;
      }
      state.hydration[source] = 'loaded';
      const { entry } = payload;
      if (!entry || !isValidPayload({ source, ...entry })) return;
      const current = state[source];
      if (current && Date.parse(entry.savedAt) <= Date.parse(current.savedAt)) return;
      state[source] = { items: entry.items, savedAt: entry.savedAt };
    },
    /**
     * Forgets the in-memory lists (storage and hydration status untouched). Not used by app code
     * (the feed cache is public data and survives logout and failures); it resets the shared app
     * store between tests.
     */
    feedCacheCleared(state) {
      state.news = null;
      state.apod = null;
    },
  },
});

export const { feedCacheSaved, feedCacheHydrated, feedCacheCleared } = feedCacheSlice.actions;
export const feedCacheReducer = feedCacheSlice.reducer;

const NO_ITEMS: readonly DiscoveryItem[] = [];

export const selectFeedCacheEntry = (state: RootState, source: FeedSource): FeedCacheEntry | null =>
  state.feedCache[source];

/** The cached items of `source`, or a stable empty array. */
export const selectFeedCacheItems = (state: RootState, source: FeedSource): readonly DiscoveryItem[] =>
  state.feedCache[source]?.items ?? NO_ITEMS;

export const selectFeedCacheSavedAt = (state: RootState, source: FeedSource): string | null =>
  state.feedCache[source]?.savedAt ?? null;

export const selectFeedCacheHydration = (state: RootState, source: FeedSource): FeedCacheHydration =>
  state.feedCache.hydration[source];
