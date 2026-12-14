import { act, fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { baseApi } from '@/services/api/base-api';
import { SPACEFLIGHT_NEWS_BASE_URL } from '@/services/config';
import { store } from '@/store';

// T24: the real Home route with the real store and news endpoint; only `fetch` is mocked.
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

const FIRST_TITLE = 'What’s Happening in Space Policy December 13-19, 2026';

let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(() => {
  fetchSpy = jest
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async () => new Response(JSON.stringify(newsArticlesPage), { status: 200 }));
  store.dispatch(signedIn(user));
});

afterEach(async () => {
  await act(() => {
    store.dispatch(baseApi.util.resetApiState());
    store.dispatch(signedOut());
  });
  jest.clearAllTimers(); // renderRouter uses fake timers
  fetchSpy.mockRestore();
});

describe('Home news feed', () => {
  it('loads the news feed on the Home tab', async () => {
    await renderRouter('./src/app');

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('header', { name: 'Space news' })).toBeOnTheScreen();
    expect(await screen.findByText(FIRST_TITLE)).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /^News: / })).toHaveLength(2);
    expect((fetchSpy.mock.calls[0][0] as Request).url).toBe(`${SPACEFLIGHT_NEWS_BASE_URL}/articles/?limit=20`);
  });

  it('opens /discovery/news-<id> with only the canonical discovery ID when a card is pressed', async () => {
    const router = await renderRouter('./src/app');
    await screen.findByText(FIRST_TITLE);

    await fireEvent.press(screen.getByRole('button', { name: new RegExp(`^News: ${FIRST_TITLE}`) }));

    expect(screen).toHavePathname('/discovery/news-41423');
    expect(screen).toHaveSegments(['(app)', 'discovery', '[id]']);
    // Only the ID travels in the route; no article fields are passed as params.
    expect(router.getPathnameWithParams()).toBe('/discovery/news-41423');
    // The details route still is the T09 placeholder (the real details screen is T26).
    expect(screen.getByText('Item ID: news-41423')).toBeOnTheScreen();
  });
});
