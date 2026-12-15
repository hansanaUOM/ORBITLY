import type { TypedStartListening } from '@reduxjs/toolkit';

import { FEED_SOURCES, loadFeedCache, type FeedSource } from '@/features/offline/feed-cache';
import { feedCacheHydrated, type FeedCacheHydratedPayload } from '@/features/offline/feed-cache-slice';
import type { RootState } from '@/store';
import { storeInitialised } from '@/store/actions';

/*
 * Launch hydration of the feed cache (T33), registered on each store's listener middleware.
 *
 * Runs once per store, when `setupStore` dispatches `storeInitialised` (the listener removes itself
 * first, so it can never run twice). Each source is read independently with `loadFeedCache`; one
 * source's missing/corrupt record or storage error never delays or blocks the other.
 *
 * Nothing waits for it: session restore, the splash screen and navigation are independent, and
 * Home shows its loading state until a source is hydrated (or live data arrives). It only reads:
 * nothing is written to storage. A late read can't replace a list saved this session (the reducer
 * keeps the newer `savedAt`), and a failed read never clears anything.
 */

export type FeedCacheHydrationStartListening = TypedStartListening<RootState>;

async function readSource(source: FeedSource): Promise<FeedCacheHydratedPayload> {
  const result = await loadFeedCache(source);
  switch (result.status) {
    case 'found':
      return { source, status: 'loaded', entry: { items: result.value.items, savedAt: result.value.savedAt } };
    case 'missing':
    case 'invalid': // unusable; left in place until the next successful save overwrites it
      return { source, status: 'loaded', entry: null };
    case 'error':
      return { source, status: 'failed' };
  }
}

export function startFeedCacheHydration(startListening: FeedCacheHydrationStartListening) {
  startListening({
    actionCreator: storeInitialised,
    effect: async (_action, listenerApi) => {
      listenerApi.unsubscribe(); // once per store
      await Promise.all(
        FEED_SOURCES.map(async (source) => {
          listenerApi.dispatch(feedCacheHydrated(await readSource(source)));
        })
      );
    },
  });
}
