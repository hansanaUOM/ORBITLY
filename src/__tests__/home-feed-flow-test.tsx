import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { feedCacheCleared } from '@/features/offline/feed-cache-slice';
import { AppErrorMessages } from '@/services/api/app-error';
import { baseApi } from '@/services/api/base-api';
import { SPACEFLIGHT_NEWS_BASE_URL } from '@/services/config';
import { store } from '@/store';
import {
  answerHomeRequests,
  apodDateFromUrl,
  isApodListUrl,
  isNewsListUrl,
  jsonResponse,
} from '@/test-utils/home-fetch';

// T24–T25: the real Home route with the real store, news and APOD endpoints; only `fetch` is mocked.
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);

const user: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: 'https://dummyjson.com/icon/emilys/128',
};

const NEWS_TITLE = 'What’s Happening in Space Policy December 13-19, 2026';
const APOD_TITLE = 'Geminid Meteors over MAGIC Telescopes';

let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(async () => {
  // T33: Home shows a saved list instead of an error/empty state, and every successful load saves
  // one (T32). Start each test without a saved list, in storage and in the shared store's memory.
  await AsyncStorage.clear();
  store.dispatch(feedCacheCleared());
  fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => answerHomeRequests(input));
});

afterEach(async () => {
  await act(async () => {
    store.dispatch(baseApi.util.resetApiState());
    store.dispatch(signedOut());
    // Flush RTK's batched store notification (a fake timer) BEFORE clearing timers. If it is cleared
    // instead, the shared store's autoBatchEnhancer stays "notification queued" and never notifies
    // React again, so the next test's screen stops updating.
    await jest.runOnlyPendingTimersAsync();
  });
  jest.clearAllTimers(); // renderRouter uses fake timers
  fetchSpy.mockRestore();
});

const requestedUrls = () => fetchSpy.mock.calls.map(([input]) => (input as Request).url);
const newsRequests = () => requestedUrls().filter(isNewsListUrl).length;
const apodRequests = () => requestedUrls().filter(isApodListUrl).length;

/** Fails the news or APOD request with `status` (the other one still succeeds). */
function failRequests(which: 'news' | 'apod', status = 503) {
  fetchSpy.mockImplementation(async (input) => {
    const { url } = input as Request;
    const failing = which === 'news' ? isNewsListUrl(url) : isApodListUrl(url);
    return failing ? jsonResponse({ detail: 'Upstream exploded' }, status) : answerHomeRequests(input);
  });
}

async function openHome(profile: AuthUser = user) {
  store.dispatch(signedIn(profile));
  return renderRouter('./src/app');
}

describe('Home layout', () => {
  it('shows the greeting, then the APOD section, then the news feed', async () => {
    await openHome();

    expect(await screen.findByText(NEWS_TITLE)).toBeOnTheScreen();
    expect(await screen.findByText(APOD_TITLE)).toBeOnTheScreen();
    const headers = screen.getAllByRole('header').map((header) => header.props.children as string);
    expect(headers).toEqual(['Hello, Emily', 'Astronomy Picture of the Day', 'Space news']);
    expect(screen.getAllByRole('button', { name: /^News: / })).toHaveLength(2);
    // The greeting shows only the first name, never the email.
    expect(screen.queryByText(/emily\.johnson@/)).toBeNull();
  });

  it('greets without a name (no "undefined") when the profile has no first name', async () => {
    await openHome({ ...user, firstName: '  ' });

    expect(await screen.findByRole('header', { name: 'Hello' })).toBeOnTheScreen();
    expect(screen.queryByText(/undefined|null/)).toBeNull();
    expect(await screen.findByText(NEWS_TITLE)).toBeOnTheScreen();
  });

  it('shows the news and the APOD loading card while the APOD request is still pending', async () => {
    fetchSpy.mockImplementation((input) =>
      isApodListUrl((input as Request).url) ? new Promise(() => undefined) : Promise.resolve(answerHomeRequests(input))
    );

    await openHome();

    expect(await screen.findByText(NEWS_TITLE)).toBeOnTheScreen();
    expect(screen.getByRole('progressbar', { name: 'Loading the picture of the day…' })).toBeOnTheScreen();
  });
});

describe('navigation', () => {
  it('opens /discovery/news-<id> with only the canonical discovery ID when a news card is pressed', async () => {
    const router = await openHome();

    await fireEvent.press(await screen.findByRole('button', { name: new RegExp(`^News: ${NEWS_TITLE}`) }));

    expect(screen).toHavePathname('/discovery/news-41423');
    expect(screen).toHaveSegments(['(app)', 'discovery', '[id]']);
    expect(router.getPathnameWithParams()).toBe('/discovery/news-41423');
    // T26: Details shows the article straight from Home's cached list (no extra request).
    expect(await screen.findByRole('header', { name: NEWS_TITLE })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Read full article' })).toBeOnTheScreen();
    expect(requestedUrls().filter((url) => url.includes('/articles/41423/'))).toEqual([]);
  });

  it('opens /discovery/apod-<date> with only the canonical discovery ID when the APOD is pressed', async () => {
    const router = await openHome();
    const apodCard = await screen.findByRole('button', { name: new RegExp(`^Astronomy Picture of the Day: ${APOD_TITLE}`) });
    const date = apodDateFromUrl(requestedUrls().find(isApodListUrl) ?? '');

    await fireEvent.press(apodCard);

    expect(screen).toHavePathname(`/discovery/apod-${date}`);
    expect(router.getPathnameWithParams()).toBe(`/discovery/apod-${date}`);
    // T26: Details shows the APOD from the cached highlight query (no per-date request).
    expect(await screen.findByRole('header', { name: APOD_TITLE })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Open on NASA' })).toBeOnTheScreen();
    expect(apodRequests()).toBe(1);
    expect(requestedUrls().filter((url) => /apod-basic\/\d{6}$/.test(url))).toEqual([]);
  });
});

describe('APOD and news are independent', () => {
  it('still shows the news cards when APOD fails, with a compact APOD error', async () => {
    failRequests('apod');

    await openHome();

    expect(await screen.findByText(NEWS_TITLE)).toBeOnTheScreen();
    expect(await screen.findByText("Couldn't load the picture of the day")).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't load space news")).toBeNull();
    expect(screen.queryByText(/Upstream exploded/)).toBeNull();
  });

  it('still shows the APOD when the news fails, with the news error and Retry below it', async () => {
    failRequests('news');

    await openHome();

    expect(await screen.findByText(APOD_TITLE)).toBeOnTheScreen();
    expect(await screen.findByText("Couldn't load space news")).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'Hello, Emily' })).toBeOnTheScreen();
    expect(screen.queryByText("Couldn't load the picture of the day")).toBeNull();
  });

  it('APOD Retry refetches only APOD, and the news cards stay', async () => {
    failRequests('apod');
    await openHome();
    await screen.findByText("Couldn't load the picture of the day");
    await screen.findByText(NEWS_TITLE);
    expect([newsRequests(), apodRequests()]).toEqual([1, 1]);
    fetchSpy.mockImplementation(async (input) => answerHomeRequests(input)); // NASA is back

    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText(APOD_TITLE)).toBeOnTheScreen();
    expect([newsRequests(), apodRequests()]).toEqual([1, 2]);
    expect(screen.getAllByRole('button', { name: /^News: / })).toHaveLength(2);
  });

  it('news Retry refetches only the news, and the APOD stays', async () => {
    failRequests('news', 500);
    await openHome();
    await screen.findByText("Couldn't load space news");
    await screen.findByText(APOD_TITLE);
    fetchSpy.mockImplementation(async (input) => answerHomeRequests(input));

    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText(NEWS_TITLE)).toBeOnTheScreen();
    expect([newsRequests(), apodRequests()]).toEqual([2, 1]);
    expect(screen.getByText(APOD_TITLE)).toBeOnTheScreen();
  });

  it('pull-to-refresh refetches only the news', async () => {
    await openHome();
    await screen.findByText(NEWS_TITLE);
    await screen.findByText(APOD_TITLE);

    const list = screen.getByTestId('news-feed');
    await act(async () => list.props.refreshControl.props.onRefresh());

    await waitFor(() => expect(newsRequests()).toBe(2));
    expect(apodRequests()).toBe(1);
    expect(screen.getByText(APOD_TITLE)).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /^News: / })).toHaveLength(2);
  });

  it('shows both errors (and both Retry buttons) when everything is offline', async () => {
    fetchSpy.mockRejectedValue(new TypeError('Network request failed'));

    await openHome();

    expect(await screen.findByText("Couldn't load space news")).toBeOnTheScreen();
    expect(await screen.findByText("Couldn't load the picture of the day")).toBeOnTheScreen();
    expect(screen.getAllByText(AppErrorMessages.network)).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(2);
    expect(requestedUrls().some((url) => url.startsWith(SPACEFLIGHT_NEWS_BASE_URL))).toBe(true);
  });
});
