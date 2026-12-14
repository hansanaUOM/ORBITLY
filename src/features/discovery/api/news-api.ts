import type { FetchBaseQueryError, FetchBaseQueryMeta } from '@reduxjs/toolkit/query';

import { buildDiscoveryId, isValidSourceId } from '@/features/discovery/discovery-id';
import { normalizeNewsArticle, normalizeNewsArticles } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { baseApi } from '@/services/api/base-api';
import { SPACEFLIGHT_NEWS_BASE_URL } from '@/services/config';

/*
 * Spaceflight News API v4 endpoints (T21). Contract verified live and against the API's OpenAPI
 * schema (`/v4/schema/`, version 4.39.1) on 2026-12-14:
 *
 *   GET /v4/articles/?limit=N  → { count, next, previous, results: Article[] }, newest first
 *   GET /v4/articles/{id}/     → Article; unknown or non-integer ID → HTTP 404 { detail }
 *
 * - `limit` ≤ 0 is silently replaced by the server default (10), and very large pages are slow
 *   (500 took ~12 s, 1000 ended in a Cloudflare 504), so the limit is clamped to 1–100 here.
 * - Results are returned as `DiscoveryItem`s (T20 normalisers); DTOs never leave this module.
 *
 * Both endpoints use a `queryFn` around the shared `baseQuery` (15 s timeout, T19) instead of
 * `query` + `transformResponse`: a value thrown from `transformResponse` becomes a logged
 * `SerializedError` (toAppError → `unknown`), whereas the `queryFn` returns a typed
 * `FetchBaseQueryError` that `toAppError` maps to the right `AppError` kind.
 */

export const NEWS_ARTICLE_TAG = 'NewsArticle' as const;
/** Tag ID provided by every list query (also when it fails), so invalidating it refetches the feed. */
export const NEWS_LIST_TAG_ID = 'LIST';

export const DEFAULT_NEWS_LIMIT = 20;
export const MAX_NEWS_LIMIT = 100;

export type GetNewsArticlesArgs = {
  /** Articles per request; clamped to 1–`MAX_NEWS_LIMIT` (non-numbers → `DEFAULT_NEWS_LIMIT`). */
  limit: number;
};

/** A Spaceflight News article ID as used in `DiscoveryItem.sourceId`, e.g. `"41423"`. */
export type NewsArticleId = DiscoveryItem['sourceId'];

/** Returns a whole number between 1 and `MAX_NEWS_LIMIT`. */
export function toNewsLimit(limit: number): number {
  if (!Number.isFinite(limit)) {
    return DEFAULT_NEWS_LIMIT;
  }
  return Math.min(MAX_NEWS_LIMIT, Math.max(1, Math.floor(limit)));
}

export const newsArticlesUrl = (limit: number) => `${SPACEFLIGHT_NEWS_BASE_URL}/articles/?limit=${toNewsLimit(limit)}`;

/** Callers must validate `id` first (`isValidSourceId('news', id)`); it is inserted into the path. */
export const newsArticleUrl = (id: NewsArticleId) => `${SPACEFLIGHT_NEWS_BASE_URL}/articles/${id}/`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * A 2xx body that doesn't match the contract. Reported as `PARSING_ERROR` (the body couldn't be
 * turned into the expected data) so `toAppError` gives `invalid-response`. The raw body is not kept.
 */
function invalidResponseError(meta: FetchBaseQueryMeta | undefined): FetchBaseQueryError {
  return {
    status: 'PARSING_ERROR',
    originalStatus: meta?.response?.status ?? 200,
    data: '',
    error: 'Invalid Spaceflight News response',
  };
}

/** Returned without a request when `getNewsArticle` gets a malformed ID (e.g. from a deep link). */
export const INVALID_NEWS_ID_ERROR: FetchBaseQueryError = {
  status: 'CUSTOM_ERROR',
  error: 'Invalid news article ID',
  data: { code: 'invalidId' },
};

/**
 * Keeps the error kind but drops response bodies (never shown or stored; T19).
 * A non-JSON *error* body — e.g. Cloudflare's `text/plain` "error code: 504" — makes
 * `fetchBaseQuery` report `PARSING_ERROR`; its HTTP status is restored so `toAppError` reports a
 * server error rather than an invalid response.
 */
function toNewsError(error: FetchBaseQueryError, meta: FetchBaseQueryMeta | undefined): FetchBaseQueryError {
  if (error.status === 'PARSING_ERROR') {
    return error.originalStatus >= 400 ? { status: error.originalStatus, data: null } : invalidResponseError(meta);
  }
  if (typeof error.status === 'number') {
    return { status: error.status, data: null };
  }
  return error;
}

/**
 * Validates and normalises a `/articles/` page.
 * - not an object with a `results` array → invalid response;
 * - `results: []` → `[]` (a valid, genuinely empty page: the UI shows its empty state; the feed
 *   cache never stores empty lists, CLAUDE.md §3.9);
 * - malformed articles are skipped, but a non-empty page without a single usable article is an
 *   invalid response, never an "empty" success that would hide the failure.
 */
function parseArticlesPage(body: unknown): DiscoveryItem[] | null {
  if (!isRecord(body) || !Array.isArray(body.results)) {
    return null;
  }
  const items = normalizeNewsArticles(body.results);
  return body.results.length > 0 && items.length === 0 ? null : items;
}

export const newsApi = baseApi.enhanceEndpoints({ addTagTypes: [NEWS_ARTICLE_TAG] }).injectEndpoints({
  endpoints: (build) => ({
    /** The newest articles (server order: newest first). */
    getNewsArticles: build.query<DiscoveryItem[], GetNewsArticlesArgs>({
      queryFn: async ({ limit }, _api, _extraOptions, baseQuery) => {
        const { data, error, meta } = await baseQuery({ url: newsArticlesUrl(limit) });
        if (error) {
          return { error: toNewsError(error, meta) };
        }
        const items = parseArticlesPage(data);
        return items ? { data: items } : { error: invalidResponseError(meta) };
      },
      providesTags: (items) => [
        { type: NEWS_ARTICLE_TAG, id: NEWS_LIST_TAG_ID },
        ...(items ?? []).map((item) => ({ type: NEWS_ARTICLE_TAG, id: item.id })),
      ],
    }),

    /** One article by its Spaceflight News ID (`DiscoveryItem.sourceId`, e.g. `"41423"`). */
    getNewsArticle: build.query<DiscoveryItem, NewsArticleId>({
      queryFn: async (id, _api, _extraOptions, baseQuery) => {
        if (!isValidSourceId('news', id)) {
          return { error: INVALID_NEWS_ID_ERROR };
        }
        const { data, error, meta } = await baseQuery({ url: newsArticleUrl(id) });
        if (error) {
          return { error: toNewsError(error, meta) };
        }
        const item = normalizeNewsArticle(data);
        // The body must be the article that was asked for, not just any valid article.
        return item && item.sourceId === id ? { data: item } : { error: invalidResponseError(meta) };
      },
      // Tagged by app-wide ID (`news-41423`), also on failure, so invalidating it retries the query.
      providesTags: (_item, _error, id) =>
        isValidSourceId('news', id) ? [{ type: NEWS_ARTICLE_TAG, id: buildDiscoveryId('news', id) }] : [],
    }),
  }),
});

export const { useGetNewsArticlesQuery, useGetNewsArticleQuery } = newsApi;
