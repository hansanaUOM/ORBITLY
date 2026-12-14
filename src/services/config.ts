/**
 * Central API configuration (T18). Every remote endpoint is built from these absolute HTTPS base
 * URLs (decision D11), so a future Orbitly backend can replace them in one place.
 *
 * No imports: this module must stay dependency-free so any layer can use it without cycles.
 */

/** DummyJSON: authentication (login, simulated registration, /auth/me, /auth/refresh). */
export const DUMMYJSON_BASE_URL = 'https://dummyjson.com';

/** Spaceflight News API v4: discovery articles (`/articles/`, `/articles/{id}/`). */
export const SPACEFLIGHT_NEWS_BASE_URL = 'https://api.spaceflightnewsapi.net/v4';

/**
 * NASA Astronomy Picture of the Day — "APOD Basic" JSON API (T22). Needs **no API key**.
 * `?date_from=YYMMDD&date_to=YYMMDD&per_page=N` (list, newest first, `per_page` ≤ 25) and
 * `/YYMMDD` (one entry). Replaced `api.nasa.gov/planetary/apod`, which was taken offline on
 * 2026-12-01 (NASA's "APOD Feed And API User Guide", api.nasa.gov).
 */
export const NASA_APOD_BASE_URL = 'https://science.nasa.gov/wp-json/wp/v2/apod-basic';
