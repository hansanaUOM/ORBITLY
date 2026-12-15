import type { DiscoveryItem, DiscoverySource } from '@/features/discovery/types';
import { parseStoredDiscoveryItem } from '@/features/favourites/favourites-storage';
import { readJson, writeJson, type LocalReadResult } from '@/services/storage/local-storage';

/*
 * Feed cache (T32): the last successful, valid, non-empty discovery list per source, kept in
 * AsyncStorage so it can be shown offline (T33) and its items opened in Details (T34).
 *
 * One independent record per source under a versioned key (`orbitly.feedCache.v1.<source>`):
 *   { version: 1, source, savedAt: ISO timestamp, items: DiscoveryItem[] (full snapshots) }
 *
 * Validation is all-or-nothing, in both directions:
 *   - Saving: an empty list, a non-array, or a list with any invalid item, an item of the other
 *     source or a duplicate ID is rejected and storage is not touched, so a valid cache is never
 *     replaced by unusable data.
 *   - Loading: the record is `invalid` unless its version, source, timestamp and every item are
 *     valid. Our own writes are validated, so any bad item means corruption or tampering.
 * Nothing here throws or logs; stored content never leaves this module except as validated items.
 */

export type FeedSource = DiscoverySource;

export const FEED_SOURCES: readonly FeedSource[] = ['news', 'apod'];

export const FEED_CACHE_VERSION = 1;

/** A saved list as stored (and as held in Redux, minus `version`/`source`). */
export type FeedCacheRecord = {
  version: typeof FEED_CACHE_VERSION;
  source: FeedSource;
  /** When the list was saved (ISO 8601, UTC). */
  savedAt: string;
  /** Never empty. Full `DiscoveryItem` snapshots, all of `source`, unique IDs, in feed order. */
  items: DiscoveryItem[];
};

export const isFeedSource = (value: unknown): value is FeedSource =>
  typeof value === 'string' && (FEED_SOURCES as readonly string[]).includes(value);

/** `orbitly.feedCache.v1.news` / `orbitly.feedCache.v1.apod`. */
export function feedCacheStorageKey(source: FeedSource): string {
  return `orbitly.feedCache.v${FEED_CACHE_VERSION}.${source}`;
}

/** An ISO 8601 timestamp (`YYYY-MM-DDTHH:mm…`) that parses to a real time. */
export const isFeedCacheTimestamp = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value) && !Number.isNaN(Date.parse(value));

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * The list rebuilt from known fields if it is cacheable for `source`: a non-empty array whose every
 * entry is a valid `DiscoveryItem` of that source with a unique ID. Otherwise `null`.
 */
export function toCacheableItems(source: FeedSource, items: unknown): DiscoveryItem[] | null {
  if (!Array.isArray(items) || items.length === 0) return null;
  const seen = new Set<string>();
  const result: DiscoveryItem[] = [];
  for (const raw of items) {
    const item = parseStoredDiscoveryItem(raw);
    if (!item || item.source !== source || seen.has(item.id)) return null;
    seen.add(item.id);
    result.push(item);
  }
  return result;
}

/** Parses a stored record for `source`; `null` if anything about it is invalid. */
export function parseFeedCacheRecord(source: FeedSource, value: unknown): FeedCacheRecord | null {
  if (!isRecord(value)) return null;
  if (value.version !== FEED_CACHE_VERSION || value.source !== source) return null;
  if (!isFeedCacheTimestamp(value.savedAt)) return null;
  const items = toCacheableItems(source, value.items);
  return items ? { version: FEED_CACHE_VERSION, source, savedAt: value.savedAt, items } : null;
}

/**
 * - `saved`: written; `record` is exactly what is now stored.
 * - `rejected`: empty or invalid list; storage was not touched.
 * - `error`: storage failed; the previously stored record (if any) is unchanged as far as the app
 *   can tell, and nothing should claim the new list was persisted.
 */
export type SaveFeedCacheResult =
  | { status: 'saved'; record: FeedCacheRecord }
  | { status: 'rejected' }
  | { status: 'error' };

/** Saves `items` as the cache of `source` if they are cacheable (see `toCacheableItems`). */
export async function saveFeedCache(
  source: FeedSource,
  items: unknown,
  now: number = Date.now()
): Promise<SaveFeedCacheResult> {
  if (!isFeedSource(source)) return { status: 'rejected' };
  const cacheable = toCacheableItems(source, items);
  if (!cacheable) return { status: 'rejected' };
  const record: FeedCacheRecord = {
    version: FEED_CACHE_VERSION,
    source,
    savedAt: new Date(now).toISOString(),
    items: cacheable,
  };
  return (await writeJson(feedCacheStorageKey(source), record)) ? { status: 'saved', record } : { status: 'error' };
}

/** Loads the cache of `source`: `found` (validated), `missing`, `invalid` (corrupt/old) or `error`. */
export function loadFeedCache(source: FeedSource): Promise<LocalReadResult<FeedCacheRecord>> {
  return readJson(feedCacheStorageKey(source), (value) => parseFeedCacheRecord(source, value));
}
