import type { TypedStartListening } from '@reduxjs/toolkit';

import { apodApi } from '@/features/discovery/api/apod-api';
import { newsApi } from '@/features/discovery/api/news-api';
import { APOD_HIGHLIGHT_DAYS, NEWS_FEED_LIMIT } from '@/features/discovery/hooks/use-discovery-feed';
import { connectivityChanged } from '@/features/offline/connectivity-slice';
import type { RootState } from '@/store';

/*
 * Automatic refresh on reconnection (T35), registered on each store's listener middleware.
 *
 * Strategy (decision for T35): a listener on T30's `connectivityChanged` action, NOT RTK Query's
 * `setupListeners` + `refetchOnReconnect`. RTK refetches on every `onOnline` it is given (it doesn't
 * know the previous state) and only queries that currently have subscribers; this keeps the single
 * NetInfo subscription (T30), detects real transitions itself and refreshes Home's two lists
 * whichever screen is visible.
 *
 * Transition detection: the last KNOWN connectivity (`true`/`false`; `null` = unknown is skipped)
 * is remembered per store. Only `false` → `true` is a reconnection, so:
 *   - launch (`null` → `true`) or a preloaded online state never refreshes;
 *   - repeated `true` (or `false`) notifications never refresh;
 *   - `false` → `null` → `true` (connected, then internet confirmed: NetInfo's usual order) is ONE
 *     reconnection, refreshed when `true` arrives; `true` → `null` → `true` is not one.
 *
 * Refresh: news and APOD are requested independently with the exact arguments Home uses, so the
 * same RTK Query cache entries are updated (the feed cache saves them through T32 on success).
 * `forceRefetch` bypasses cached data; a request already in flight for the same entry is joined
 * by RTK, never duplicated. `subscribe: false` adds no subscription. Only while signed in (Home
 * exists only then). Details queries are not refetched here.
 */

export type ReconnectRefreshStartListening = TypedStartListening<RootState>;

export function startReconnectRefresh(startListening: ReconnectRefreshStartListening) {
  let lastKnownOnline: boolean | null = null;

  startListening({
    actionCreator: connectivityChanged,
    effect: (action, listenerApi) => {
      // Also covers a store created with a known state (preloaded), before any notification.
      const previous = listenerApi.getOriginalState().connectivity.isOnline;
      if (previous !== null) lastKnownOnline = previous;

      const next = action.payload;
      const reconnected = lastKnownOnline === false && next === true;
      if (next !== null) lastKnownOnline = next;

      if (!reconnected || listenerApi.getState().auth.status !== 'signedIn') return;
      const options = { subscribe: false, forceRefetch: true } as const;
      listenerApi.dispatch(newsApi.endpoints.getNewsArticles.initiate({ limit: NEWS_FEED_LIMIT }, options));
      listenerApi.dispatch(apodApi.endpoints.getRecentApod.initiate({ days: APOD_HIGHLIGHT_DAYS }, options));
    },
  });
}
