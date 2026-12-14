import { act, fireEvent } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import { newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import type { AuthUser } from '@/features/auth/types';
import { baseApi } from '@/services/api/base-api';
import { SPACEFLIGHT_NEWS_BASE_URL } from '@/services/config';
import { store } from '@/store';
import { answerHomeRequests, jsonResponse } from '@/test-utils/home-fetch';

// Renders the real route files in src/app (including the root layout, its Redux Provider and the
// auth guards). Auth state is driven through the app's real store, exactly as T13/T15 will do.
const APP_DIR = './src/app';

// Since T15 the root layout restores the saved session on launch; with an empty in-memory
// SecureStore the first launch finishes as signed out (later tests start signed in/out explicitly).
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

afterEach(() => {
  store.dispatch(signedOut());
});

describe('navigation when signed out', () => {
  it('opens the Login screen of the auth flow and does not show the app tabs', async () => {
    await renderRouter(APP_DIR);

    expect(screen).toHavePathname('/login');
    expect(screen.getByRole('header', { name: 'Sign in' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Favourites/ })).toBeNull();
  });

  it('redirects protected app routes (deep links) to Login', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/discovery/news-1' });

    expect(screen).toHavePathname('/login');
    expect(screen.queryByTestId('discovery-details')).toBeNull();
  });

  it('navigates between Login and Register inside the auth stack', async () => {
    await renderRouter(APP_DIR);

    await fireEvent.press(screen.getByRole('button', { name: 'Create an account' }));
    expect(screen).toHavePathname('/register');
    expect(screen.getByRole('header', { name: 'Create account' })).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Back to sign in' }));
    expect(screen).toHavePathname('/login');
  });
});

describe('navigation when signed in', () => {
  let fetchSpy: jest.SpiedFunction<typeof fetch>;

  beforeEach(() => {
    // Home loads the news feed and APOD (T24–T25), and Details may fetch one article (T26): answer
    // them with real responses, never the network.
    fetchSpy = jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) =>
        (input as Request).url === `${SPACEFLIGHT_NEWS_BASE_URL}/articles/41423/`
          ? jsonResponse(newsArticlesPage.results[0])
          : answerHomeRequests(input)
      );
    store.dispatch(signedIn(user));
  });

  afterEach(async () => {
    // Runs before RNTL's unmount, so the reset re-renders Home: keep it inside act().
    await act(async () => {
      store.dispatch(baseApi.util.resetApiState());
      await jest.runOnlyPendingTimersAsync(); // flush RTK's batched notification (CLAUDE.md §3.11)
    });
    fetchSpy.mockRestore();
  });

  it('opens the Home tab and shows the Home, Favourites and Profile tabs', async () => {
    await renderRouter(APP_DIR);

    expect(screen).toHavePathname('/');
    expect(screen.getByRole('header', { name: 'Space news' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Home/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Favourites/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Profile/ })).toBeOnTheScreen();
  });

  it('switches tabs when a tab is pressed', async () => {
    await renderRouter(APP_DIR);

    await fireEvent.press(screen.getByRole('button', { name: /Favourites/ }));
    expect(screen).toHavePathname('/favourites');
    // The real Favourites tab (T29): this user has saved nothing yet.
    expect(await screen.findByText('No favourites yet')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: /Profile/ }));
    expect(screen).toHavePathname('/profile');
  });

  it('does not allow the auth screens while signed in', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/login' });

    expect(screen).not.toHavePathname('/login');
    expect(screen).toHavePathname('/');
  });

  it('opens the Details route with its ID parameter, stacked above the tabs', async () => {
    await renderRouter(APP_DIR, { initialUrl: '/discovery/news-41423' });

    expect(screen).toHavePathname('/discovery/news-41423');
    expect(screen).toHaveSegments(['(app)', 'discovery', '[id]']);
    // The real Details screen (T26) loads the article by its ID.
    expect(
      await screen.findByRole('header', { name: 'What’s Happening in Space Policy December 13-19, 2026' })
    ).toBeOnTheScreen();
    // The (tabs) anchor sits underneath, so Back returns to the app instead of leaving it.
    expect(screen.getByText('Space news', { includeHiddenElements: true })).toBeTruthy();
  });

  it('returns to Login when the user signs out (guard flips)', async () => {
    await renderRouter(APP_DIR);
    expect(screen).toHavePathname('/');

    await act(() => {
      store.dispatch(signedOut());
    });

    expect(screen).toHavePathname('/login');
    expect(screen.getByRole('header', { name: 'Sign in' })).toBeOnTheScreen();
  });
});
