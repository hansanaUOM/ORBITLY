import { isAnyOf, type TypedStartListening } from '@reduxjs/toolkit';

import { apodApi } from '@/features/discovery/api/apod-api';
import { newsApi } from '@/features/discovery/api/news-api';
import { saveFeedCache, toCacheableItems, type FeedSource } from '@/features/offline/feed-cache';
import { feedCacheSaved } from '@/features/offline/feed-cache-slice';
import type { RootState } from '@/store';

/*
 * Write-on-success feed caching (T32), registered on each store's listener middleware.
 *
 * Only the fulfilled actions of the two LIST endpoints are handled (`getNewsArticles`,
 * `getRecentApod`); detail endpoints and rejected requests are never matched, so a failure can't
 * write or clear anything. A fulfilled payload is saved only if `saveFeedCache` accepts it
 * (non-empty, every item a valid `DiscoveryItem` of that source); otherwise nothing happens and the
 * previous cache stays.
 *
 * Ordering (per source; the two sources never interact):
 *   1. Stale results: a request that started before the newest result already accepted (valid and
 *      queued for saving) for that source is ignored (RTK's `meta.startedTimeStamp`), so a slow
 *      older request can't replace a newer list. Ties (same millisecond) count as newer. Empty or
 *      invalid results are never accepted, so they can't block an older but valid list either.
 *   2. Writes run one at a time in acceptance order; a queued write is skipped when a newer one for
 *      the same source is queued behind it.
 *   3. Redux is updated (`feedCacheSaved`) only after a write succeeded, with exactly the stored
 *      record, so memory never claims a list that isn't persisted. A failed write changes nothing
 *      in Redux; the next successful fetch tries again.
 */

export type FeedCacheStartListening = TypedStartListening<RootState>;

const isListFulfilled = isAnyOf(newsApi.endpoints.getNewsArticles.matchFulfilled, apodApi.endpoints.getRecentApod.matchFulfilled);

export function startFeedCachePersistence(startListening: FeedCacheStartListening) {
  const latestStarted: Record<FeedSource, number> = { news: -Infinity, apod: -Infinity };
  const newestWrite: Record<FeedSource, number> = { news: 0, apod: 0 };
  const tails: Record<FeedSource, Promise<void>> = { news: Promise.resolve(), apod: Promise.resolve() };
  let writeCount = 0;

  startListening({
    matcher: isListFulfilled,
    effect: (action, listenerApi) => {
      const source: FeedSource = newsApi.endpoints.getNewsArticles.matchFulfilled(action) ? 'news' : 'apod';
      // Empty or invalid: nothing to save, and it doesn't count as the newest accepted result.
      const items = toCacheableItems(source, action.payload);
      if (!items) return;
      const started = action.meta.startedTimeStamp;
      if (started < latestStarted[source]) return; // an older request finished late
      latestStarted[source] = started;

      const version = ++writeCount;
      newestWrite[source] = version;
      tails[source] = tails[source].then(async () => {
        if (newestWrite[source] !== version) return; // superseded by a newer queued list
        const result = await saveFeedCache(source, items);
        if (result.status === 'saved') {
          const { savedAt, items: saved } = result.record;
          listenerApi.dispatch(feedCacheSaved({ source, items: saved, savedAt }));
        }
      });
    },
  });
}
