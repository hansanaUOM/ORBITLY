import type { DiscoverySource } from '@/features/discovery/types';

/*
 * Discovery ID format: `<source>-<sourceId>` (also the Details route param, CLAUDE.md §3.6).
 *
 *   news-41423        Spaceflight News article 41423 (positive integer, no leading zeros)
 *   apod-2026-12-13   APOD for 13 December 2026 (a real calendar date, YYYY-MM-DD, ≥ 1995-06-16)
 *
 * The prefix keeps the sources apart even when their own IDs could coincide, and each source's ID
 * is validated strictly, so IDs from deep links or storage can't smuggle in arbitrary text.
 */

/** The first APOD was published on 1995-06-16. */
const FIRST_APOD_DATE = '1995-06-16';

const NEWS_SOURCE_ID = /^[1-9]\d{0,15}$/;
const APOD_SOURCE_ID = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True for a real calendar date `YYYY-MM-DD` (e.g. rejects `2026-02-30`). */
export function isCalendarDate(value: string): boolean {
  const match = APOD_SOURCE_ID.exec(value);
  if (!match) {
    return false;
  }
  const [, year, month, day] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Whether `sourceId` is a valid ID for `source`. */
export function isValidSourceId(source: DiscoverySource, sourceId: string): boolean {
  if (source === 'news') {
    return NEWS_SOURCE_ID.test(sourceId) && Number.isSafeInteger(Number(sourceId));
  }
  // String comparison is chronological for YYYY-MM-DD.
  return isCalendarDate(sourceId) && sourceId >= FIRST_APOD_DATE;
}

/**
 * Builds `<source>-<sourceId>`. Throws for an invalid `sourceId` (a programming error: normalisers
 * validate with `isValidSourceId` first, so untrusted data never reaches this throw).
 */
export function buildDiscoveryId(source: DiscoverySource, sourceId: string): string {
  if (!isValidSourceId(source, sourceId)) {
    throw new Error(`Invalid ${source} source ID.`);
  }
  return `${source}-${sourceId}`;
}

export type ParsedDiscoveryId = { source: DiscoverySource; sourceId: string };

/** Parses a discovery ID; `null` for anything malformed (unknown source, bad or extra characters). */
export function parseDiscoveryId(id: unknown): ParsedDiscoveryId | null {
  if (typeof id !== 'string') {
    return null;
  }
  const separator = id.indexOf('-');
  if (separator <= 0) {
    return null;
  }
  const source = id.slice(0, separator);
  const sourceId = id.slice(separator + 1);
  if ((source !== 'news' && source !== 'apod') || !isValidSourceId(source, sourceId)) {
    return null;
  }
  return { source, sourceId };
}
