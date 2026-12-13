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

/** NASA Astronomy Picture of the Day endpoint (needs `api_key`). */
export const NASA_APOD_URL = 'https://api.nasa.gov/planetary/apod';

/** NASA's shared, heavily rate-limited demo key, used when no personal key is configured. */
export const NASA_DEMO_KEY = 'DEMO_KEY';

/**
 * Returns the configured key, or `DEMO_KEY` when it is missing **or empty/blank**. The plan's
 * `?? 'DEMO_KEY'` alone would keep `""` — which is exactly what a copied, unfilled `.env.example`
 * (`EXPO_PUBLIC_NASA_API_KEY=`) produces — and every APOD request would then fail.
 */
export function resolveNasaApiKey(configured: string | undefined): string {
  const key = configured?.trim();
  return key ? key : NASA_DEMO_KEY;
}

/**
 * NASA API key from `EXPO_PUBLIC_NASA_API_KEY` (`.env.local`), falling back to `DEMO_KEY`.
 *
 * NOT A SECRET: Expo inlines `EXPO_PUBLIC_*` values into the JavaScript bundle at build time, so
 * anyone can read it from the app. That is acceptable for a free NASA key; never put real secrets
 * in `EXPO_PUBLIC_*` variables. Never log it, show it, or put it in Redux state or route params.
 *
 * Must stay a static dot-notation reference (`process.env.EXPO_PUBLIC_…`): Expo only inlines that
 * form (not `process.env['…']` or destructuring).
 */
export const NASA_API_KEY: string = resolveNasaApiKey(process.env.EXPO_PUBLIC_NASA_API_KEY);
