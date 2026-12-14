import { apodImageCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { NASA_APOD_BASE_URL, SPACEFLIGHT_NEWS_BASE_URL } from '@/services/config';

/*
 * Test helpers for screens that load Home's discovery content (T24–T25). Bodies are the real API
 * fixtures. Not a test file (lives outside __tests__).
 */

export const isNewsListUrl = (url: string) => url.startsWith(`${SPACEFLIGHT_NEWS_BASE_URL}/articles/?`);
export const isApodListUrl = (url: string) => url.startsWith(`${NASA_APOD_BASE_URL}?`);

export const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

/**
 * The newest date the recent-APOD request asks for (`date_to=YYMMDD` → `YYYY-MM-DD`). Answering
 * with an entry on this date keeps it inside the requested window whatever the (fake) clock says.
 */
export function apodDateFromUrl(url: string): string {
  const code = /[?&]date_to=(\d{2})(\d{2})(\d{2})/.exec(url);
  if (!code) {
    throw new Error(`Not a recent-APOD URL: ${url}`);
  }
  const year = Number(code[1]) >= 95 ? `19${code[1]}` : `20${code[1]}`;
  return `${year}-${code[2]}-${code[3]}`;
}

/** A recent-APOD list response: the real image entry, dated as the request's newest day. */
export function apodListResponseFor(url: string, entry: Record<string, unknown> = apodImageCurrent): Response {
  return jsonResponse([{ ...entry, date: apodDateFromUrl(url) }]);
}

/** Answers Home's two requests successfully (real fixtures); anything else is a test error. */
export function answerHomeRequests(input: RequestInfo | URL): Response {
  const { url } = input as Request;
  if (isNewsListUrl(url)) {
    return jsonResponse(newsArticlesPage);
  }
  if (isApodListUrl(url)) {
    return apodListResponseFor(url);
  }
  throw new Error(`Unexpected request to ${url}`);
}
