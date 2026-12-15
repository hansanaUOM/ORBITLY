import type { SerializedError } from '@reduxjs/toolkit';
import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

import { DEFAULT_NEWS_LIMIT, useGetNewsArticlesQuery } from '@/features/discovery/api/news-api';
import { useGetRecentApodQuery } from '@/features/discovery/api/apod-api';
import type { DiscoveryItem } from '@/features/discovery/types';
import type { FeedSource } from '@/features/offline/feed-cache';
import { useIsOnline } from '@/features/offline/use-is-online';
import {
  selectFeedCacheEntry,
  selectFeedCacheHydration,
  type FeedCacheEntry,
  type FeedCacheHydration,
} from '@/features/offline/feed-cache-slice';
import { useAppSelector } from '@/store/hooks';

/** Articles requested by Home's news feed (one page; the API allows up to 100). */
export const NEWS_FEED_LIMIT = DEFAULT_NEWS_LIMIT;

/**
 * Days searched for Home's latest APOD. A few days (not 1) so a day NASA skipped, or today's picture
 * not being published yet, still leaves the most recent one in the result (newest first).
 */
export const APOD_HIGHLIGHT_DAYS = 3;

export type DiscoveryFeedError = FetchBaseQueryError | SerializedError;

/** The live query fields the selection needs (a subset of an RTK Query hook result). */
export type LiveFeedState = {
  data: DiscoveryItem[] | undefined;
  isError: boolean;
  error: DiscoveryFeedError | undefined;
};

/**
 * What a Home section shows. Exactly one of these holds:
 * - `items.length > 0`: show the cards (`origin` says where they came from);
 * - `isLoading`: nothing to show yet, and the answer isn't known (request or cache read pending);
 * - `error`: the live request failed and there is no saved list;
 * - `isEmpty`: the live response was a valid empty list and there is no saved list.
 */
export type DiscoveryFeedView = {
  items: readonly DiscoveryItem[];
  /** `cache` only while showing the saved list; `live` otherwise (including loading/error/empty). */
  origin: 'live' | 'cache';
  /** When the shown saved list was saved (ISO 8601); `null` unless `origin` is `cache`. */
  savedAt: string | null;
  isLoading: boolean;
  isEmpty: boolean;
  error: DiscoveryFeedError | undefined;
};

export type DiscoveryFeed = DiscoveryFeedView & {
  /**
   * The latest request (launch, Retry, pull-to-refresh or the T35 reconnection refresh) failed while
   * cards are still shown (saved list, or live data RTK Query kept). Only while known to be online:
   * offline, the banner already explains it. See `selectRefreshFailed`.
   */
  refreshFailed: boolean;
  /** Refetches this source's live list only (Retry / pull-to-refresh). */
  refetch: () => Promise<unknown>;
};

const NO_ITEMS: readonly DiscoveryItem[] = [];

/**
 * Chooses between live data and the saved list (pure; T33):
 * 1. A non-empty live list always wins (RTK Query keeps it through a failed refresh).
 * 2. Otherwise the saved list: while the request is loading, after it failed, or when it returned
 *    an empty list (an empty response never hides a valid saved list).
 * 3. Otherwise, while the saved list may still be read at launch (`pending`), keep loading rather
 *    than showing an error or empty state that might be wrong a moment later.
 * 4. Then the live outcome: an empty list → empty state; a failure → error; else still loading.
 */
export function selectDiscoveryFeed(
  live: LiveFeedState,
  cache: FeedCacheEntry | null,
  hydration: FeedCacheHydration
): DiscoveryFeedView {
  const none = { origin: 'live' as const, savedAt: null, error: undefined };
  if (live.data && live.data.length > 0) {
    return { ...none, items: live.data, isLoading: false, isEmpty: false };
  }
  if (cache && cache.items.length > 0) {
    return { items: cache.items, origin: 'cache', savedAt: cache.savedAt, isLoading: false, isEmpty: false, error: undefined };
  }
  if (hydration === 'pending') {
    return { ...none, items: NO_ITEMS, isLoading: true, isEmpty: false };
  }
  if (live.data !== undefined) {
    return { ...none, items: NO_ITEMS, isLoading: false, isEmpty: true };
  }
  if (live.isError) {
    return { ...none, items: NO_ITEMS, isLoading: false, isEmpty: false, error: live.error };
  }
  // Request in flight (`isError` is false while a Retry is pending, so this replaces the error).
  return { ...none, items: NO_ITEMS, isLoading: true, isEmpty: false };
}

/**
 * Whether a section should show its non-blocking "Couldn't update" notice (T36, pure). True only when
 * all of these hold:
 * - cards are shown (`items` non-empty): with nothing to show, the section's own error state applies;
 * - the latest request for the source failed (`isError`; it is false while a request is pending, so
 *   a Retry or refresh in progress hides the notice, and a later success clears it);
 * - the device is known to be online (`true`). Offline (`false`) the offline banner already explains
 *   why nothing updates, and while unknown (`null`, e.g. `false → null → true` while reconnecting)
 *   an error from the offline period would be misleading.
 * An empty live response is not a failure (the saved list is shown without this notice).
 */
export function selectRefreshFailed(view: DiscoveryFeedView, live: LiveFeedState, isOnline: boolean | null): boolean {
  return view.items.length > 0 && live.isError && isOnline === true;
}

/**
 * One Home section's content (`news` or `apod`): its own live RTK Query list (the same request and
 * cache entry as before, so no extra network calls) combined with that source's saved list. The two
 * sources are independent: each section calls this with its own source, and `refetch` only
 * re-requests that source. Only the active source's query runs (the other is skipped).
 */
export function useDiscoveryFeed(source: FeedSource): DiscoveryFeed {
  const news = useGetNewsArticlesQuery({ limit: NEWS_FEED_LIMIT }, { skip: source !== 'news' });
  const apod = useGetRecentApodQuery({ days: APOD_HIGHLIGHT_DAYS }, { skip: source !== 'apod' });
  const live = source === 'news' ? news : apod;
  const cache = useAppSelector((state) => selectFeedCacheEntry(state, source));
  const hydration = useAppSelector((state) => selectFeedCacheHydration(state, source));
  const isOnline = useIsOnline();

  const liveState: LiveFeedState = { data: live.data, isError: live.isError, error: live.error };
  const view = selectDiscoveryFeed(liveState, cache, hydration);
  return { ...view, refreshFailed: selectRefreshFailed(view, liveState, isOnline), refetch: live.refetch };
}
