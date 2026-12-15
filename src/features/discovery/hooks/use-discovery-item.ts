import { skipToken, type FetchBaseQueryError } from '@reduxjs/toolkit/query';
import type { SerializedError } from '@reduxjs/toolkit';
import { shallowEqual } from 'react-redux';

import { apodApi, useGetApodByDateQuery } from '@/features/discovery/api/apod-api';
import { newsApi, useGetNewsArticleQuery } from '@/features/discovery/api/news-api';
import { buildDiscoveryId, parseDiscoveryId, type ParsedDiscoveryId } from '@/features/discovery/discovery-id';
import type { DiscoveryItem } from '@/features/discovery/types';
import { selectFavouritesHydrated } from '@/features/favourites/favourites-slice';
import { useIsOnline } from '@/features/offline/use-is-online';
import { toAppError, type AppError } from '@/services/api/app-error';
import type { RootState } from '@/store';
import { useAppSelector } from '@/store/hooks';

/*
 * Resolves a Details route ID to a `DiscoveryItem` (T26, offline sources T34):
 *
 *   1. validate with `parseDiscoveryId`: anything malformed → not found, and no request
 *   2. local sources, in this order (`selectLocalDiscoveryMatch`; reading never changes them):
 *      a. RTK Query's memory cache: the item inside any cached news/APOD list (Home's queries,
 *         whatever their arguments), then the item's own cached single-item result
 *      b. the persistent feed cache (T32/T33) of the item's source
 *      c. the signed-in user's favourites snapshot (only once THEIR favourites are loaded)
 *   3. otherwise the item's own endpoint: `getNewsArticle(sourceId)` / `getApodByDate(date)`,
 *      but never while known to be offline (`isOnline === false`): then the screen waits while a
 *      local source is still loading (`selectLocalLookupPending`), and otherwise says "Not
 *      available offline" at once (no request, no 15 s timeout). Unknown connectivity (`null`)
 *      behaves like online. When connectivity returns, the request starts by itself.
 *
 * A local hit skips the request. The one exception is 2a's own single-item result: its query stays
 * subscribed (no request, the data is cached), so RTK keeps that entry instead of dropping it after
 * 60 s, which would make the screen reload.
 *
 * Results use the query's `currentData` (never `data`), so when the route ID changes, the
 * previous item is never shown under the new ID while the new one loads.
 */

/**
 * Why an item can't be shown. `unusable`: the API answered, but not with the requested item.
 * `offline`: the device is offline and no local source has the item.
 */
export type DiscoveryNotFoundReason = 'invalid-id' | 'missing' | 'unusable' | 'offline';

/** Where a local item was found (2a list / 2a single item / 2b / 2c above). */
export type LocalDiscoverySource = 'list-cache' | 'item-cache' | 'feed-cache' | 'favourites';

export type LocalDiscoveryMatch = { item: DiscoveryItem; source: LocalDiscoverySource };

export type DiscoveryItemState =
  | { status: 'loading' }
  | {
      status: 'ready';
      item: DiscoveryItem;
      /** `request`: the item's own query result; `cache`: a list, the feed cache or favourites. */
      origin: 'cache' | 'request';
      /** The exact source; omitted for a result that just arrived from the request. */
      source?: LocalDiscoverySource;
    }
  | { status: 'not-found'; reason: DiscoveryNotFoundReason; retry?: () => void }
  | { status: 'error'; error: AppError; retry: () => void };

/*
 * `RootState['api']` is typed from the base `baseApi` (no tag types), while the tag-enhanced
 * endpoints' selectors expect their own state type. At runtime it is the same `api` slice: these
 * aliases only bridge that typing gap for `select(args)(state)`.
 */
type NewsListState = Parameters<ReturnType<typeof newsApi.endpoints.getNewsArticles.select>>[0];
type ApodListState = Parameters<ReturnType<typeof apodApi.endpoints.getRecentApod.select>>[0];
type NewsItemState = Parameters<ReturnType<typeof newsApi.endpoints.getNewsArticle.select>>[0];
type ApodItemState = Parameters<ReturnType<typeof apodApi.endpoints.getApodByDate.select>>[0];

/** Finds `id` in every cached list of the list endpoint for its source (no request). */
export function selectCachedDiscoveryItem(state: RootState, parsed: ParsedDiscoveryId): DiscoveryItem | undefined {
  const id = buildDiscoveryId(parsed.source, parsed.sourceId);
  if (parsed.source === 'news') {
    for (const args of newsApi.util.selectCachedArgsForQuery(state, 'getNewsArticles')) {
      const found = newsApi.endpoints.getNewsArticles.select(args)(state as unknown as NewsListState).data?.find((item) => item.id === id);
      if (found) return found;
    }
    return undefined;
  }
  for (const args of apodApi.util.selectCachedArgsForQuery(state, 'getRecentApod')) {
    const found = apodApi.endpoints.getRecentApod.select(args)(state as unknown as ApodListState).data?.find((item) => item.id === id);
    if (found) return found;
  }
  return undefined;
}

/** The item's own cached single-item result (`getNewsArticle` / `getApodByDate`), if it succeeded. */
export function selectCachedItemResult(state: RootState, parsed: ParsedDiscoveryId): DiscoveryItem | undefined {
  const item =
    parsed.source === 'news'
      ? newsApi.endpoints.getNewsArticle.select(parsed.sourceId)(state as unknown as NewsItemState).data
      : apodApi.endpoints.getApodByDate.select(parsed.sourceId)(state as unknown as ApodItemState).data;
  return item && item.id === buildDiscoveryId(parsed.source, parsed.sourceId) ? item : undefined;
}

/**
 * The first local source holding the item, in priority order (see the top of this file). Read
 * only. Favourites count only once the signed-in user's own list is loaded, so a previous user's
 * favourites can never answer during a user switch.
 */
export function selectLocalDiscoveryMatch(state: RootState, parsed: ParsedDiscoveryId): LocalDiscoveryMatch | undefined {
  const id = buildDiscoveryId(parsed.source, parsed.sourceId);

  const fromList = selectCachedDiscoveryItem(state, parsed);
  if (fromList) return { item: fromList, source: 'list-cache' };

  const fromItemQuery = selectCachedItemResult(state, parsed);
  if (fromItemQuery) return { item: fromItemQuery, source: 'item-cache' };

  const fromFeedCache = state.feedCache[parsed.source]?.items.find((item) => item.id === id);
  if (fromFeedCache) return { item: fromFeedCache, source: 'feed-cache' };

  if (selectFavouritesHydrated(state) && Object.prototype.hasOwnProperty.call(state.favourites.entries, id)) {
    const favourite = state.favourites.entries[id].item;
    if (favourite.id === id) return { item: favourite, source: 'favourites' };
  }
  return undefined;
}

/** The item from any local source (no request). */
export function selectLocalDiscoveryItem(state: RootState, parsed: ParsedDiscoveryId): DiscoveryItem | undefined {
  return selectLocalDiscoveryMatch(state, parsed)?.item;
}

/**
 * True while a local source that might hold an item of `source` is still loading: that source's
 * feed cache (launch hydration) or the signed-in user's favourites. Offline, the screen waits for
 * these instead of saying "Not available offline" too early.
 */
export function selectLocalLookupPending(state: RootState, source: ParsedDiscoveryId['source']): boolean {
  if (state.feedCache.hydration[source] === 'pending') return true;
  return state.auth.user !== null && !selectFavouritesHydrated(state);
}

const INVALID_ARGUMENT_CODES = new Set(['invalidId', 'invalidDate']);

/**
 * Maps a failed item request: 404 → `missing`; the endpoint rejecting the ID/date itself →
 * `invalid-id`; an answer that isn't the requested item (wrong date, malformed body) → `unusable`
 * (offers Retry, in case it was a transient bad response). Everything else (offline, timeout, 5xx,
 * 429…) stays a retryable error: a network failure is never reported as "not found".
 */
function toFailureState(error: FetchBaseQueryError | SerializedError, retry: () => void): DiscoveryItemState {
  const data = 'data' in error ? error.data : undefined;
  const code = typeof data === 'object' && data !== null ? (data as { code?: unknown }).code : undefined;
  if (typeof code === 'string' && INVALID_ARGUMENT_CODES.has(code)) {
    return { status: 'not-found', reason: 'invalid-id' };
  }
  const appError = toAppError(error);
  if (appError.kind === 'not-found') {
    return { status: 'not-found', reason: 'missing' };
  }
  if (appError.kind === 'invalid-response') {
    return { status: 'not-found', reason: 'unusable', retry };
  }
  return { status: 'error', error: appError, retry };
}

export function useDiscoveryItem(id: unknown): DiscoveryItemState {
  const parsed = parseDiscoveryId(id);
  const offline = useIsOnline() === false;
  // A new `{ item, source }` object per call: compare its (stable) fields, or every store update
  // would re-render the screen.
  const match = useAppSelector((state) => (parsed ? selectLocalDiscoveryMatch(state, parsed) : undefined), shallowEqual);
  const localPending = useAppSelector((state) => (parsed ? selectLocalLookupPending(state, parsed.source) : false));

  // Only the query for this ID's source runs. It is skipped when a list, the feed cache or the
  // favourites have the item, and when offline with nothing local (no pointless request). Its own
  // cached result keeps it subscribed (no request) so that entry isn't dropped.
  const runQuery = parsed !== null && (match ? match.source === 'item-cache' : !offline);
  const newsQuery = useGetNewsArticleQuery(runQuery && parsed?.source === 'news' ? parsed.sourceId : skipToken);
  const apodQuery = useGetApodByDateQuery(runQuery && parsed?.source === 'apod' ? parsed.sourceId : skipToken);

  if (!parsed) {
    return { status: 'not-found', reason: 'invalid-id' };
  }
  if (match) {
    return match.source === 'item-cache'
      ? { status: 'ready', item: match.item, origin: 'request', source: match.source }
      : { status: 'ready', item: match.item, origin: 'cache', source: match.source };
  }
  if (offline) {
    // Wait for the feed cache / favourites before concluding the item isn't stored here.
    return localPending ? { status: 'loading' } : { status: 'not-found', reason: 'offline' };
  }

  const query = parsed.source === 'news' ? newsQuery : apodQuery;
  const retry = () => void query.refetch();
  if (query.currentData) {
    return { status: 'ready', item: query.currentData, origin: 'request' };
  }
  // `isError` is false while a retry is in flight, so the screen shows loading meanwhile.
  if (query.isError && query.error) {
    return toFailureState(query.error, retry);
  }
  return { status: 'loading' };
}
