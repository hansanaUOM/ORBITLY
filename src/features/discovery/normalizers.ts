import { buildDiscoveryId, isValidSourceId } from '@/features/discovery/discovery-id';
import type { DiscoveryItem, DiscoveryMediaType } from '@/features/discovery/types';

/*
 * DTO → DiscoveryItem normalisers (T20). Pure and total: they accept `unknown`, never throw, and
 * return `null` (single) or skip the item (lists) when a required field is unusable:
 *
 *   required  → id (news: positive integer; APOD: valid date) and a non-empty title
 *   optional  → safe fallbacks: summary '', imageUrl null, publishedAt null, externalUrl null,
 *               credit omitted, sourceName a fixed default
 *
 * Text fields are converted to plain text (the current APOD format sends HTML), so the UI never
 * renders markup. `imageUrl` is only ever an HTTPS image URL — never a video, embed or web page.
 */

export const APOD_SOURCE_NAME = 'NASA APOD';
export const NEWS_FALLBACK_SOURCE_NAME = 'Spaceflight News';

// --- Generic helpers -------------------------------------------------------------------------------

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodeEntity(entity: string, body: string): string {
  const lower = body.toLowerCase();
  if (lower.startsWith('#')) {
    const codePoint = lower.startsWith('#x') ? parseInt(lower.slice(2), 16) : parseInt(lower.slice(1), 10);
    return Number.isInteger(codePoint) && codePoint > 0 && codePoint <= 0x10ffff
      ? String.fromCodePoint(codePoint)
      : entity;
  }
  return NAMED_ENTITIES[lower] ?? entity;
}

/**
 * Converts a possibly-HTML string to trimmed, single-spaced plain text: tags removed, common
 * entities decoded, and stray spaces before punctuation (left by removed links) tidied.
 * Returns `''` for non-strings.
 */
export function toPlainText(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, body: string) => decodeEntity(entity, body))
    .replace(/\s+/g, ' ')
    .replace(/\s+([,;:.!?])/g, '$1')
    .trim();
}

const isHttpsUrl = (value: unknown): value is string => typeof value === 'string' && /^https:\/\/\S+$/i.test(value);

const isHttpUrl = (value: unknown): value is string => typeof value === 'string' && /^https?:\/\/\S+$/i.test(value);

/** HTTPS URL whose path (before `?`/`#`) ends with an image file extension. */
export function isImageFileUrl(value: unknown): value is string {
  return isHttpsUrl(value) && /\.(jpe?g|png|gif|webp|avif)$/i.test(value.split(/[?#]/)[0]);
}

/** Valid ISO 8601 date or date-time (`YYYY-MM-DD…`) → returned as given; otherwise `null`. */
function toIsoDate(value: unknown): string | null {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) && !Number.isNaN(Date.parse(value))
    ? value
    : null;
}

/** Keeps the first item per ID (pages can overlap while new articles are published). */
function uniqueById(items: DiscoveryItem[]): DiscoveryItem[] {
  const seen = new Set<string>();
  return items.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
}

const withCredit = (item: DiscoveryItem, credit: string): DiscoveryItem => (credit ? { ...item, credit } : item);

// --- Spaceflight News ------------------------------------------------------------------------------

function newsCredit(authors: unknown): string {
  if (!Array.isArray(authors)) {
    return '';
  }
  return authors
    .map((author) => (isRecord(author) ? toPlainText(author.name) : ''))
    .filter(Boolean)
    .join(', ');
}

/** Normalises one Spaceflight News article (`NewsArticleDto`); `null` if it has no valid ID or title. */
export function normalizeNewsArticle(value: unknown): DiscoveryItem | null {
  if (!isRecord(value)) {
    return null;
  }
  const { id, title } = value;
  const sourceId = typeof id === 'number' && Number.isSafeInteger(id) ? String(id) : '';
  const cleanTitle = toPlainText(title);
  if (!isValidSourceId('news', sourceId) || !cleanTitle) {
    return null;
  }

  const item: DiscoveryItem = {
    id: buildDiscoveryId('news', sourceId),
    source: 'news',
    sourceId,
    title: cleanTitle,
    summary: toPlainText(value.summary),
    // News image URLs often have no file extension (CDN paths), so any HTTPS URL is accepted.
    imageUrl: isHttpsUrl(value.image_url) ? value.image_url : null,
    mediaType: 'article',
    publishedAt: toIsoDate(value.published_at),
    sourceName: toPlainText(value.news_site) || NEWS_FALLBACK_SOURCE_NAME,
    externalUrl: isHttpUrl(value.url) ? value.url : null,
  };
  return withCredit(item, newsCredit(value.authors));
}

/** Normalises a `results` array; invalid entries are skipped and duplicates removed. */
export function normalizeNewsArticles(results: unknown): DiscoveryItem[] {
  if (!Array.isArray(results)) {
    return [];
  }
  return uniqueById(results.map(normalizeNewsArticle).filter((item): item is DiscoveryItem => item !== null));
}

// --- NASA APOD -------------------------------------------------------------------------------------

function apodMediaType(mediaType: unknown): DiscoveryMediaType {
  const type = typeof mediaType === 'string' ? mediaType.trim().toLowerCase() : '';
  return type === 'image' ? 'image' : type === 'video' ? 'video' : 'other';
}

/**
 * Picks a displayable picture:
 * - image: the standard `url` if it is an image file (legacy format), else `hdurl` (current format,
 *   where raw `url` is the web page).
 * - video/other: only something that is verifiably an image file — a legacy `thumbnail_url` or the
 *   current format's still frame in `hdurl`. A video's `url` (e.g. a YouTube embed) is never used.
 */
function apodImageUrl(value: Record<string, unknown>, mediaType: DiscoveryMediaType): string | null {
  if (mediaType === 'image') {
    if (isImageFileUrl(value.url)) return value.url;
    if (isHttpsUrl(value.hdurl)) return value.hdurl; // documented as the full-size image
    return null;
  }
  const candidates = [value.thumbnail_url, value.hdurl, value.url];
  return candidates.find(isImageFileUrl) ?? null;
}

/** The APOD web page: `permalink` (current format), else the classic `apod.nasa.gov/apod/apYYMMDD.html`. */
function apodPageUrl(value: Record<string, unknown>, date: string): string {
  if (isHttpUrl(value.permalink)) {
    return value.permalink;
  }
  const [year, month, day] = date.split('-');
  return `https://apod.nasa.gov/apod/ap${year.slice(2)}${month}${day}.html`;
}

/** Legacy titles can end with a stray "Credit:" label (real example: 1997-01-21). */
const cleanApodTitle = (title: unknown) => toPlainText(title).replace(/\s*\bCredit:?$/i, '').trim();

/** Drops a leading "Explanation:" label (current format). */
const cleanApodSummary = (explanation: unknown) => toPlainText(explanation).replace(/^Explanation:\s*/i, '');

/** Drops a leading "Image Credit & Copyright:" style label; the UI adds its own. */
const cleanApodCredit = (credit: unknown) =>
  toPlainText(credit).replace(/^(?:image\s+)?credit(?:\s*(?:&|and)\s*copyright)?\s*:\s*/i, '');

/** Normalises one APOD entry (`ApodDto`, either format); `null` if it has no valid date or title. */
export function normalizeApod(value: unknown): DiscoveryItem | null {
  if (!isRecord(value)) {
    return null;
  }
  const date = typeof value.date === 'string' ? value.date.trim() : '';
  const title = cleanApodTitle(value.title);
  if (!isValidSourceId('apod', date) || !title) {
    return null;
  }

  const mediaType = apodMediaType(value.media_type);
  const item: DiscoveryItem = {
    id: buildDiscoveryId('apod', date),
    source: 'apod',
    sourceId: date,
    title,
    summary: cleanApodSummary(value.explanation),
    imageUrl: apodImageUrl(value, mediaType),
    mediaType,
    publishedAt: date,
    sourceName: APOD_SOURCE_NAME,
    externalUrl: apodPageUrl(value, date),
  };
  // `credit` (current format) and `copyright` carry the same text; legacy has `copyright` only,
  // and only for non-public-domain images.
  return withCredit(item, cleanApodCredit(value.credit ?? value.copyright));
}

/**
 * Normalises an APOD response: a single entry (`date=`) or an array (`count=`, date ranges, the raw
 * feed). Invalid entries are skipped and duplicate dates removed.
 */
export function normalizeApodResponse(value: unknown): DiscoveryItem[] {
  const entries = Array.isArray(value) ? value : [value];
  return uniqueById(entries.map(normalizeApod).filter((item): item is DiscoveryItem => item !== null));
}
