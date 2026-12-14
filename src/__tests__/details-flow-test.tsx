import { act, fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { AppErrorMessages } from '@/services/api/app-error';
import { baseApi } from '@/services/api/base-api';
import { SPACEFLIGHT_NEWS_BASE_URL } from '@/services/config';
import { store } from '@/store';
import { answerHomeRequests, isApodListUrl, isNewsListUrl, jsonResponse } from '@/test-utils/home-fetch';

// T26: the real Details route (deep links), with the real store and endpoints; only `fetch` is
// mocked. Home sits underneath (stack anchor) and loads its own requests, answered normally.
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  WebBrowserResultType: { OPENED: 'opened', CANCEL: 'cancel', DISMISS: 'dismiss', LOCKED: 'locked' },
}));

const user: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: 'https://dummyjson.com/icon/emilys/128',
};

// An article that is NOT in Home's cached list, so Details must request it.
const OTHER_ID = 41000;
const OTHER_ARTICLE = { ...newsArticlesPage.results[1], id: OTHER_ID, title: 'An older spaceflight story' };
const OTHER_URL = `${SPACEFLIGHT_NEWS_BASE_URL}/articles/${OTHER_ID}/`;

let fetchSpy: jest.SpiedFunction<typeof fetch>;

/** Home's requests succeed; the article request is answered by `respond`. */
function serveArticle(respond: () => Promise<Response>) {
  fetchSpy.mockImplementation((input) =>
    (input as Request).url === OTHER_URL ? respond() : Promise.resolve(answerHomeRequests(input))
  );
}

beforeEach(() => {
  fetchSpy = jest.spyOn(globalThis, 'fetch');
  store.dispatch(signedIn(user));
});

afterEach(async () => {
  await act(async () => {
    store.dispatch(baseApi.util.resetApiState());
    store.dispatch(signedOut());
    await jest.runOnlyPendingTimersAsync(); // flush RTK's batched notification (CLAUDE.md §3.11)
  });
  jest.clearAllTimers();
  fetchSpy.mockRestore();
});

const requestedUrls = () => fetchSpy.mock.calls.map(([input]) => (input as Request).url);
const articleRequests = () => requestedUrls().filter((url) => url === OTHER_URL).length;

describe('Details route', () => {
  it('shows the loading state while the item is fetched, then its content', async () => {
    let release: () => void = () => undefined;
    serveArticle(
      () =>
        new Promise((resolve) => {
          release = () => resolve(jsonResponse(OTHER_ARTICLE));
        })
    );

    await renderRouter('./src/app', { initialUrl: `/discovery/news-${OTHER_ID}` });

    expect(await screen.findByRole('progressbar', { name: 'Loading details…' })).toBeOnTheScreen();
    await act(async () => release());
    expect(await screen.findByRole('header', { name: 'An older spaceflight story' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Read full article' })).toBeOnTheScreen();
  });

  it('shows a retryable error when offline (not "not found"); Retry refetches only the item', async () => {
    let online = false;
    serveArticle(() =>
      online ? Promise.resolve(jsonResponse(OTHER_ARTICLE)) : Promise.reject(new TypeError('Network request failed'))
    );
    await renderRouter('./src/app', { initialUrl: `/discovery/news-${OTHER_ID}` });

    expect(await screen.findByText(AppErrorMessages.network)).toBeOnTheScreen();
    expect(screen.queryByText('Content not found')).toBeNull();
    const before = { news: requestedUrls().filter(isNewsListUrl).length, apod: requestedUrls().filter(isApodListUrl).length };
    expect(articleRequests()).toBe(1);

    online = true;
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByRole('header', { name: 'An older spaceflight story' })).toBeOnTheScreen();
    expect(articleRequests()).toBe(2);
    expect(requestedUrls().filter(isNewsListUrl)).toHaveLength(before.news);
    expect(requestedUrls().filter(isApodListUrl)).toHaveLength(before.apod);
  });

  it('shows "not found" for a genuine 404', async () => {
    serveArticle(() => Promise.resolve(jsonResponse({ detail: 'No Article matches the given query.' }, 404)));

    await renderRouter('./src/app', { initialUrl: `/discovery/news-${OTHER_ID}` });

    expect(await screen.findByText("This item doesn't exist or is no longer available.")).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
  });

  it.each(['/discovery/news-abc', '/discovery/apod-2026-02-30', '/discovery/hello'])(
    'shows "not found" for the invalid ID in %s without requesting any item',
    async (initialUrl) => {
      fetchSpy.mockImplementation(async (input) => answerHomeRequests(input)); // throws on any item URL

      await renderRouter('./src/app', { initialUrl });

      expect(await screen.findByText("This link doesn't point to a valid discovery.")).toBeOnTheScreen();
      expect(requestedUrls().every((url) => isNewsListUrl(url) || isApodListUrl(url))).toBe(true);
    }
  );

  it('"Go back" returns to Home', async () => {
    fetchSpy.mockImplementation(async (input) => answerHomeRequests(input));
    await renderRouter('./src/app', { initialUrl: '/discovery/news-abc' });

    await fireEvent.press(await screen.findByRole('button', { name: 'Go back' }));

    expect(screen).toHavePathname('/');
    expect(await screen.findByRole('header', { name: 'Hello, Emily' })).toBeOnTheScreen();
  });
});
