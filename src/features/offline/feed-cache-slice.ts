import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { DiscoveryItem } from '@/features/discovery/types';
import { isFeedCacheTimestamp, isFeedSource, type FeedSource } from '@/features/offline/feed-cache';
import type { RootState } from '@/store';

/**
 * In-memory copy of the persisted feed caches (T32), one independent entry per source. It only
 * mirrors what was successfully written to storage; hydration at launch and use by screens come
 * in T33. No storage or network work happens here.
 */
export type FeedCacheEntry = {
  /** Never empty. */
  items: DiscoveryItem[];
  /** When the list was saved (ISO 8601). */
  savedAt: string;
};

export type FeedCacheState = Record<FeedSource, FeedCacheEntry | null>;

const initialState: FeedCacheState = { news: null, apod: null };

export type FeedCacheSavedPayload = FeedCacheEntry & { source: FeedSource };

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
  },
});

export const { feedCacheSaved } = feedCacheSlice.actions;
export const feedCacheReducer = feedCacheSlice.reducer;

const NO_ITEMS: readonly DiscoveryItem[] = [];

export const selectFeedCacheEntry = (state: RootState, source: FeedSource): FeedCacheEntry | null =>
  state.feedCache[source];

/** The cached items of `source`, or a stable empty array. */
export const selectFeedCacheItems = (state: RootState, source: FeedSource): readonly DiscoveryItem[] =>
  state.feedCache[source]?.items ?? NO_ITEMS;

export const selectFeedCacheSavedAt = (state: RootState, source: FeedSource): string | null =>
  state.feedCache[source]?.savedAt ?? null;
