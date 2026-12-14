import { parseDiscoveryId } from '@/features/discovery/discovery-id';
import type { DiscoveryItem, DiscoveryMediaType } from '@/features/discovery/types';
import type { FavouriteEntry } from '@/features/favourites/types';

/*
 * Stored format of a user's favourites (T27): a JSON array of `{ item, savedAt }`, newest first,
 * under `orbitly.favourites.v1.<userId>` (the `v1` in the key versions the format). Stored data is
 * untrusted (old app versions, corruption, tampering), so every entry is validated and rebuilt
 * from known fields; invalid entries are dropped.
 */

const KEY_PREFIX = 'orbitly.favourites.v1.';

/** Per-user key. The user's stable numeric DummyJSON ID, never the username or email. */
export function favouritesStorageKey(userId: number): string {
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    throw new Error('Invalid user ID for favourites storage.');
  }
  return `${KEY_PREFIX}${userId}`;
}

const MEDIA_TYPES: readonly DiscoveryMediaType[] = ['article', 'image', 'video', 'other'];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isStringOrNull = (value: unknown): value is string | null => value === null || typeof value === 'string';
const isHttpsOrNull = (value: unknown): value is string | null =>
  value === null || (typeof value === 'string' && /^https:\/\/\S+$/i.test(value));

/** A stored `DiscoveryItem` snapshot, rebuilt with only its known fields; `null` if invalid. */
export function parseStoredDiscoveryItem(value: unknown): DiscoveryItem | null {
  if (!isRecord(value)) return null;
  const { id, source, sourceId, title, summary, imageUrl, mediaType, publishedAt, sourceName, externalUrl, credit } =
    value;
  const parsed = parseDiscoveryId(id);
  if (!parsed || parsed.source !== source || parsed.sourceId !== sourceId) return null;
  if (typeof title !== 'string' || title.trim() === '' || typeof summary !== 'string') return null;
  if (!isHttpsOrNull(imageUrl) || !isStringOrNull(publishedAt) || !isStringOrNull(externalUrl)) return null;
  if (typeof mediaType !== 'string' || !MEDIA_TYPES.includes(mediaType as DiscoveryMediaType)) return null;
  if (typeof sourceName !== 'string' || (credit !== undefined && typeof credit !== 'string')) return null;

  const item: DiscoveryItem = {
    id: id as string,
    source: parsed.source,
    sourceId: parsed.sourceId,
    title,
    summary,
    imageUrl,
    mediaType: mediaType as DiscoveryMediaType,
    publishedAt,
    sourceName,
    externalUrl,
  };
  return credit ? { ...item, credit } : item;
}

const isTimestamp = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value));

/**
 * Parses the stored list: `null` if it isn't a list at all (corrupt); otherwise the valid entries.
 * Duplicate IDs keep the oldest `savedAt` (when the item was originally saved).
 */
export function parseStoredFavourites(value: unknown): FavouriteEntry[] | null {
  if (!Array.isArray(value)) return null;
  const byId = new Map<string, FavouriteEntry>();
  for (const raw of value) {
    if (!isRecord(raw) || !isTimestamp(raw.savedAt)) continue;
    const item = parseStoredDiscoveryItem(raw.item);
    if (!item) continue;
    const existing = byId.get(item.id);
    if (!existing || Date.parse(raw.savedAt) < Date.parse(existing.savedAt)) {
      byId.set(item.id, { item, savedAt: raw.savedAt });
    }
  }
  return [...byId.values()];
}
