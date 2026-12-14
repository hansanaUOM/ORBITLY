/*
 * Discovery data model (T20).
 *
 * `*Dto` types describe what the external APIs send (verified against live responses on
 * 2026-12-14 — see `__fixtures__/api-responses.ts`). They document the expected shape only: responses are
 * untrusted, so normalisers accept `unknown` and validate every field at runtime. Screens and slices
 * use `DiscoveryItem` exclusively, never DTOs (CLAUDE.md §3.1).
 */

// --- Spaceflight News API v4 (https://api.spaceflightnewsapi.net/v4) -----------------------------

export type NewsAuthorDto = {
  name: string;
  socials: Record<string, string> | null;
};

/** One article from `GET /articles/` (inside `results`) or `GET /articles/{id}/`. */
export type NewsArticleDto = {
  id: number;
  title: string;
  authors: NewsAuthorDto[];
  /** The article on the publisher's site. */
  url: string;
  image_url: string;
  news_site: string;
  summary: string;
  /** ISO 8601, e.g. `2026-12-13T17:08:30Z`. */
  published_at: string;
  updated_at: string;
  featured: boolean;
  launches: unknown[];
  events: unknown[];
};

/** `GET /articles/?limit=&offset=` (paginated). */
export type NewsArticlesPageDto = {
  count: number;
  next: string | null;
  previous: string | null;
  results: NewsArticleDto[];
};

// --- NASA APOD -------------------------------------------------------------------------------------

/**
 * One Astronomy Picture of the Day entry. Two formats exist (both verified):
 *
 * - **Current** (since 2026-09-10; `science.nasa.gov/wp-json/wp/v2/apod-basic`, passed through by
 *   `api.nasa.gov/planetary/apod`): adds `post_id`, `permalink`, `alt`, `credit`, `basic_html*`;
 *   `explanation`/`credit`/`copyright` contain **HTML**; `hdurl` is the image (for videos a still
 *   frame); raw `url` equals `permalink`, but the api.nasa.gov pass-through rewrites `url = hdurl`.
 * - **Legacy** (before 2026-09-10): plain text; `url` is the standard image (for videos an embed
 *   URL such as YouTube); optional `hdurl`; optional `thumbnail_url` for videos (`thumbs=true`, no
 *   longer supported); `copyright` only for non-public-domain images.
 */
export type ApodDto = {
  /** `YYYY-MM-DD`. */
  date: string;
  title: string;
  explanation: string;
  /** `image`, `video`, or (current format) `iframe`; other values possible. */
  media_type: string;
  url?: string;
  hdurl?: string;
  copyright?: string;
  credit?: string;
  permalink?: string;
  post_id?: number;
  alt?: string;
  basic_html?: string;
  basic_html_url?: string;
  thumbnail_url?: string;
  service_version?: string;
};

// --- App model -------------------------------------------------------------------------------------

export type DiscoverySource = 'news' | 'apod';

/**
 * - `article`: a news article (its image, if any, is illustrative).
 * - `image`: an APOD picture.
 * - `video`: an APOD video (`imageUrl` is a still frame when the API provides one, never the video).
 * - `other`: any other APOD media (e.g. `iframe` interactive content).
 */
export type DiscoveryMediaType = 'article' | 'image' | 'video' | 'other';

/** The single model used by cards, details, favourites and the offline cache. */
export type DiscoveryItem = {
  /** Stable app-wide ID, `<source>-<sourceId>` (see `discovery-id.ts`). */
  id: string;
  source: DiscoverySource;
  /** News: the article ID as a string (`"41423"`). APOD: the date (`"2026-12-13"`). */
  sourceId: string;
  /** Plain text, trimmed, never empty (items without a usable title are dropped). */
  title: string;
  /** Plain text (HTML removed); `''` if the API gave none. */
  summary: string;
  /** HTTPS image URL, or `null` → the UI shows a themed placeholder. Never a video/page URL. */
  imageUrl: string | null;
  mediaType: DiscoveryMediaType;
  /** ISO 8601 date-time (news) or date (APOD); `null` if missing or invalid. */
  publishedAt: string | null;
  /** Display name of the source, e.g. `SpacePolicyOnline.com` or `NASA APOD`. */
  sourceName: string;
  /** HTTP(S) page for "read more", or `null` if none is available. */
  externalUrl: string | null;
  /** Plain-text credit (APOD credit/copyright, news authors); omitted when unknown. */
  credit?: string;
};
