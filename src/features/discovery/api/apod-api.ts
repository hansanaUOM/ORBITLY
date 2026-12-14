import type { FetchBaseQueryError } from '@reduxjs/toolkit/query';

import { buildDiscoveryId, isValidSourceId } from '@/features/discovery/discovery-id';
import { normalizeApod, normalizeApodResponse } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { baseApi } from '@/services/api/base-api';
import { invalidResponseError, toSafeQueryError } from '@/services/api/query-errors';
import { NASA_APOD_BASE_URL } from '@/services/config';

/*
 * NASA APOD endpoints (T22) on the "APOD Basic" JSON API, which replaced the retired
 * api.nasa.gov/planetary/apod (offline since 2026-12-01). No API key. Contract from NASA's
 * "APOD Feed And API User Guide" and live checks on 2026-12-14:
 *
 *   GET {base}?date_from=YYMMDD&date_to=YYMMDD&per_page=N → ApodDto[] (newest first, inclusive range)
 *   GET {base}/YYMMDD                                     → ApodDto; no entry → 404, impossible date → 400
 *
 * - Dates in requests use the legacy APOD code `YYMMDD` (95–99 → 1995–1999, 00–94 → 2000–2094);
 *   responses use `YYYY-MM-DD`.
 * - `per_page` is capped at 25 by the server (30 silently returns 25; 0 returns 1), and the
 *   WordPress default page size is 10, so `per_page` is always sent explicitly.
 * - Entries are normalised by the T20 normalisers (current format: HTML stripped, `hdurl` as the
 *   image or a video's still frame; the page `url` is never used as an image).
 * - Same `queryFn` pattern as the news endpoints (CLAUDE.md §3.4b).
 */

export const APOD_TAG = 'Apod' as const;
/** Tag ID provided by every recent-list query (also when it fails). */
export const APOD_LIST_TAG_ID = 'LIST';

/** The server's `per_page` cap: the most entries one request can return. */
export const MAX_APOD_DAYS = 25;
export const DEFAULT_APOD_DAYS = 7;

const INVALID_RESPONSE_MESSAGE = 'Invalid NASA APOD response';
const MS_PER_DAY = 86_400_000;
/** `YYMMDD` can't represent later years (00–94 → 2000–2094). */
const LAST_DATE_CODE_YEAR = 2094;

export type GetRecentApodArgs = {
  /** How many of the most recent APODs to return; clamped to 1–`MAX_APOD_DAYS` (non-numbers → 7). */
  days: number;
};

/** An APOD date `YYYY-MM-DD`, as used in `DiscoveryItem.sourceId` (e.g. `"2026-12-13"`). */
export type ApodDate = DiscoveryItem['sourceId'];

/** Returned without a request for a malformed or unrepresentable date (e.g. from a deep link). */
export const INVALID_APOD_DATE_ERROR: FetchBaseQueryError = {
  status: 'CUSTOM_ERROR',
  error: 'Invalid APOD date',
  data: { code: 'invalidDate' },
};

/** Returns a whole number between 1 and `MAX_APOD_DAYS`. */
export function toApodDays(days: number): number {
  if (!Number.isFinite(days)) {
    return DEFAULT_APOD_DAYS;
  }
  return Math.min(MAX_APOD_DAYS, Math.max(1, Math.floor(days)));
}

/**
 * `YYYY-MM-DD` → the API's `YYMMDD` code, or `null` unless it is a real APOD date
 * (≥ 1995-06-16, real calendar date) that `YYMMDD` can represent (≤ 2094).
 */
export function toApodDateCode(date: string): string | null {
  if (!isValidSourceId('apod', date) || Number(date.slice(0, 4)) > LAST_DATE_CODE_YEAR) {
    return null;
  }
  return `${date.slice(2, 4)}${date.slice(5, 7)}${date.slice(8, 10)}`;
}

export type ApodDateWindow = { from: ApodDate; to: ApodDate };

const utcDate = (time: number): ApodDate => new Date(time).toISOString().slice(0, 10);

/**
 * The date range searched for the `days` most recent APODs, in UTC (independent of the device's
 * time zone): from `days` days before today to today. One day more than `days` is searched because
 * today's APOD may not be published yet (it appears around midnight US Eastern time, ~05:00 UTC),
 * so the newest `days` entries are still found; `per_page = days` keeps only those.
 */
export function recentApodWindow(days: number, now: number = Date.now()): ApodDateWindow {
  return { from: utcDate(now - toApodDays(days) * MS_PER_DAY), to: utcDate(now) };
}

/** `null` if the window can't be expressed as `YYMMDD` codes (only with a badly wrong device clock). */
export function recentApodUrl(window: ApodDateWindow, days: number): string | null {
  const from = toApodDateCode(window.from);
  const to = toApodDateCode(window.to);
  if (!from || !to) {
    return null;
  }
  return `${NASA_APOD_BASE_URL}?date_from=${from}&date_to=${to}&per_page=${toApodDays(days)}`;
}

/** Callers must validate `date` first (`toApodDateCode` returns `null` for bad dates). */
export const apodByDateUrl = (dateCode: string) => `${NASA_APOD_BASE_URL}/${dateCode}`;

/**
 * Validates and normalises a list response.
 * - not an array → invalid response;
 * - `[]` → `[]` (valid and genuinely empty; the feed cache never stores empty lists, §3.9);
 * - entries are normalised (malformed ones skipped), kept only if inside the requested window,
 *   sorted newest first and limited to `days`. A non-empty response without a single usable entry
 *   is an invalid response, never an "empty" success that would hide the failure.
 */
function parseApodList(body: unknown, window: ApodDateWindow, days: number): DiscoveryItem[] | null {
  if (!Array.isArray(body)) {
    return null;
  }
  const items = normalizeApodResponse(body)
    .filter((item) => item.sourceId >= window.from && item.sourceId <= window.to)
    .sort((a, b) => (a.sourceId < b.sourceId ? 1 : -1))
    .slice(0, toApodDays(days));
  return body.length > 0 && items.length === 0 ? null : items;
}

export const apodApi = baseApi.enhanceEndpoints({ addTagTypes: [APOD_TAG] }).injectEndpoints({
  endpoints: (build) => ({
    /**
     * Up to `days` most recent APODs (newest first). Returns fewer if NASA published fewer in the
     * searched window; never more than the API returned.
     */
    getRecentApod: build.query<DiscoveryItem[], GetRecentApodArgs>({
      queryFn: async ({ days }, _api, _extraOptions, baseQuery) => {
        const window = recentApodWindow(days);
        const url = recentApodUrl(window, days);
        if (!url) {
          return { error: INVALID_APOD_DATE_ERROR };
        }
        const { data, error, meta } = await baseQuery({ url });
        if (error) {
          return { error: toSafeQueryError(error, meta, INVALID_RESPONSE_MESSAGE) };
        }
        const items = parseApodList(data, window, days);
        return items ? { data: items } : { error: invalidResponseError(meta, INVALID_RESPONSE_MESSAGE) };
      },
      providesTags: (items) => [
        { type: APOD_TAG, id: APOD_LIST_TAG_ID },
        ...(items ?? []).map((item) => ({ type: APOD_TAG, id: item.id })),
      ],
    }),

    /** The APOD of one date (`YYYY-MM-DD`, e.g. `parseDiscoveryId('apod-2026-12-13').sourceId`). */
    getApodByDate: build.query<DiscoveryItem, ApodDate>({
      queryFn: async (date, _api, _extraOptions, baseQuery) => {
        const code = toApodDateCode(date);
        if (!code) {
          return { error: INVALID_APOD_DATE_ERROR };
        }
        const { data, error, meta } = await baseQuery({ url: apodByDateUrl(code) });
        if (error) {
          return { error: toSafeQueryError(error, meta, INVALID_RESPONSE_MESSAGE) };
        }
        const item = normalizeApod(data);
        // The body must be the APOD of the requested date, not just any valid entry.
        return item && item.sourceId === date
          ? { data: item }
          : { error: invalidResponseError(meta, INVALID_RESPONSE_MESSAGE) };
      },
      // Tagged by app-wide ID (`apod-2026-12-13`), also on failure, so invalidating it retries the query.
      providesTags: (_item, _error, date) =>
        isValidSourceId('apod', date) ? [{ type: APOD_TAG, id: buildDiscoveryId('apod', date) }] : [],
    }),
  }),
});

export const { useGetRecentApodQuery, useGetApodByDateQuery } = apodApi;
