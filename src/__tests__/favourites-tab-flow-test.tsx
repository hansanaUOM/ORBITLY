import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { apodImageCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { normalizeApod, normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { FAVOURITES_EMPTY_TITLE } from '@/features/favourites/components/favourites-list';
import { selectFavouritesHydrated } from '@/features/favourites/favourites-slice';
import { baseApi } from '@/services/api/base-api';
import { store } from '@/store';
import { answerHomeRequests, isApodListUrl, isNewsListUrl } from '@/test-utils/home-fetch';

// T29 end to end: the real Favourites tab, routes, store and T27 persistence; only `fetch`,
// SecureStore and AsyncStorage (official mock) are stand-ins.
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  WebBrowserResultType: { OPENED: 'opened', CANCEL: 'cancel', DISMISS: 'dismiss', LOCKED: 'locked' },
}));

const asItem = (item: DiscoveryItem | null): DiscoveryItem => {
  if (!item) throw new Error('fixture did not normalise');
  return item;
};
const NEWS = asItem(normalizeNewsArticle(newsArticlesPage.results[0]));
const APOD = asItem(normalizeApod(apodImageCurrent));
const EMILY: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: '',
};

let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(async () => {
  await AsyncStorage.clear();
  // Offline unless Home is opened: Home's two requests are answered, anything else fails like a
  // missing network (e.g. Details looking up an item, which T34 will serve from favourites).
  fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const { url } = input as Request;
    if (isNewsListUrl(url) || isApodListUrl(url)) return answerHomeRequests(input);
    throw new TypeError('Network request failed');
  });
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

async function openFavourites(saved: { item: DiscoveryItem; savedAt: string }[]) {
  await AsyncStorage.setItem('orbitly.favourites.v1.1', JSON.stringify(saved));
  store.dispatch(signedIn(EMILY));
  const rendered = await renderRouter('./src/app', { initialUrl: '/favourites' });
  await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));
  return rendered;
}

const card = (item: DiscoveryItem) => screen.getByTestId(`favourites-list-card-${item.id}`);
const heart = (item: DiscoveryItem) => screen.getByTestId(`favourites-list-card-${item.id}-favourite`);

describe('Favourites tab', () => {
  it('lists the saved news and APOD items, newest first, without any network request', async () => {
    await openFavourites([
      { item: NEWS, savedAt: '2026-12-14T08:00:00.000Z' },
      { item: APOD, savedAt: '2026-12-14T09:00:00.000Z' },
    ]);

    expect(screen).toHavePathname('/favourites');
    const cardIds = screen.getAllByTestId(/^favourites-list-card-[a-z]+-[\d-]+$/).map((el) => el.props.testID);
    expect(cardIds).toEqual([`favourites-list-card-${APOD.id}`, `favourites-list-card-${NEWS.id}`]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('pressing a card opens Details with the item’s ID', async () => {
    await openFavourites([{ item: NEWS, savedAt: '2026-12-14T08:00:00.000Z' }]);

    await fireEvent.press(card(NEWS));

    expect(screen).toHavePathname(`/discovery/${NEWS.id}`);
  });

  it('the heart removes the item in place without opening Details', async () => {
    await openFavourites([
      { item: NEWS, savedAt: '2026-12-14T08:00:00.000Z' },
      { item: APOD, savedAt: '2026-12-14T09:00:00.000Z' },
    ]);

    await fireEvent.press(heart(APOD));

    expect(screen).toHavePathname('/favourites');
    expect(screen.queryByTestId(`favourites-list-card-${APOD.id}`)).not.toBeOnTheScreen();
    expect(card(NEWS)).toBeOnTheScreen();
  });

  it('with nothing saved, Explore switches to the Home tab', async () => {
    await openFavourites([]);
    expect(screen.getByText(FAVOURITES_EMPTY_TITLE)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Explore' }));

    expect(screen).toHavePathname('/');
    expect(await screen.findByRole('button', { name: new RegExp(`^News: ${NEWS.title}`) })).toBeOnTheScreen();
  });

  it('removing the last favourite shows the empty state', async () => {
    await openFavourites([{ item: NEWS, savedAt: '2026-12-14T08:00:00.000Z' }]);

    await fireEvent.press(heart(NEWS));

    expect(screen.getByText(FAVOURITES_EMPTY_TITLE)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Explore' })).toBeOnTheScreen();
  });
});
