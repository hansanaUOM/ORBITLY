import { skipToken, type FetchBaseQueryError } from '@reduxjs/toolkit/query';
import type { SerializedError } from '@reduxjs/toolkit';

import { apodApi, useGetApodByDateQuery } from '@/features/discovery/api/apod-api';
import { newsApi, useGetNewsArticleQuery } from '@/features/discovery/api/news-api';
import { buildDiscoveryId, parseDiscoveryId, type ParsedDiscoveryId } from '@/features/discovery/discovery-id';
import type { DiscoveryItem } from '@/features/discovery/types';
import { toAppError, type AppError } from '@/services/api/app-error';
import type { RootState } from '@/store';
import { useAppSelector } from '@/store/hooks';

/*
 * Resolves a Details route ID to a `DiscoveryItem` (T26):
 *
 *   1. validate with `parseDiscoveryId`: anything malformed → not found, and no request
 *   2. local sources (no request): the item inside an already cached news or APOD list
 *      (Home's queries, whatever their arguments). T34 adds the offline feed cache and favourites
 *      here, in `selectLocalDiscoveryItem`, without changing the Details screen.
 *   3. otherwise the item's own endpoint: `getNewsArticle(sourceId)` / `getApodByDate(date)`
 *
 * Results use the query's `currentData` (never `data`), so when the route ID changes, the
 * previous item is never shown under the new ID while the new one loads.
 */

/** Why an item can't be shown. `unusable`: the API answered, but not with the requested item. */
export type DiscoveryNotFoundReason = 'invalid-id' | 'missing' | 'unusable';

export type DiscoveryItemState =
  | { status: 'loading' }
  | { status: 'ready'; item: DiscoveryItem; origin: 'cache' | 'request' }
  | { status: 'not-found'; reason: DiscoveryNotFoundReason; retry?: () => void }
  | { status: 'error'; error: AppError; retry: () => void };

/*
 * `RootState['api']` is typed from the base `baseApi` (no tag types), while the tag-enhanced
 * endpoints' selectors expect their own state type. At runtime it is the same `api` slice: these
 * aliases only bridge that typing gap for `select(args)(state)`.
 */
type NewsListState = Parameters<ReturnType<typeof newsApi.endpoints.getNewsArticles.select>>[0];
type ApodListState = Parameters<ReturnType<typeof apodApi.endpoints.getRecentApod.select>>[0];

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

/** Every source that can answer without a request. T34 extends this (feed cache, favourites). */
export function selectLocalDiscoveryItem(state: RootState, parsed: ParsedDiscoveryId): DiscoveryItem | undefined {
  return selectCachedDiscoveryItem(state, parsed);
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
  const localItem = useAppSelector((state) => (parsed ? selectLocalDiscoveryItem(state, parsed) : undefined));

  // Only the query for this ID's source runs, and only when no local source has the item.
  const newsQuery = useGetNewsArticleQuery(parsed?.source === 'news' && !localItem ? parsed.sourceId : skipToken);
  const apodQuery = useGetApodByDateQuery(parsed?.source === 'apod' && !localItem ? parsed.sourceId : skipToken);

  if (!parsed) {
    return { status: 'not-found', reason: 'invalid-id' };
  }
  if (localItem) {
    return { status: 'ready', item: localItem, origin: 'cache' };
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
