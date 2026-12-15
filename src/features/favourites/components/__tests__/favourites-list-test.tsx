import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Provider } from 'react-redux';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { apodImageCurrent, apodVideoCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { normalizeApod, normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import {
  FAVOURITES_EMPTY_MESSAGE,
  FAVOURITES_EMPTY_TITLE,
  FAVOURITES_UNREADABLE_TITLE,
  FavouritesList,
  getSavedCountLabel,
} from '@/features/favourites/components/favourites-list';
import { selectFavourites, selectFavouritesHydrated, toggleFavourite } from '@/features/favourites/favourites-slice';
import type { FavouriteEntry } from '@/features/favourites/types';
import { setupStore, type AppStore } from '@/store';
import { interceptNextRead } from '@/test-utils/async-storage';

// Real store, real T27 slice + persistence listener (AsyncStorage: official mock), real DiscoveryCard
// and FavouriteButton. Items are real API fixtures through the real normalisers.
const asItem = (item: DiscoveryItem | null): DiscoveryItem => {
  if (!item) throw new Error('fixture did not normalise');
  return item;
};
const NEWS = asItem(normalizeNewsArticle(newsArticlesPage.results[0]));
const NEWS_2 = asItem(normalizeNewsArticle(newsArticlesPage.results[1]));
const APOD = asItem(normalizeApod(apodImageCurrent));
const VIDEO = asItem(normalizeApod(apodVideoCurrent));

const user = (id: number, firstName: string): AuthUser => ({
  id,
  username: firstName.toLowerCase(),
  firstName,
  lastName: 'Tester',
  email: `${firstName.toLowerCase()}@example.com`,
  image: '',
});
const EMILY = user(1, 'Emily');
const MICHAEL = user(2, 'Michael');

const entry = (item: DiscoveryItem, savedAt: string): FavouriteEntry => ({ item, savedAt });
/** Stores a user's favourites the way T27 does, before the store hydrates them. */
const storeFavourites = (userId: number, entries: FavouriteEntry[]) =>
  AsyncStorage.setItem(`orbitly.favourites.v1.${userId}`, JSON.stringify(entries));

let store: AppStore;
let fetchSpy: jest.SpiedFunction<typeof fetch>;
let onPressItem: jest.Mock;
let onExplore: jest.Mock;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  // The list must never use the network: any request fails the test (see the dedicated tests too).
  fetchSpy = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));
  onPressItem = jest.fn();
  onExplore = jest.fn();
});

afterEach(() => {
  fetchSpy.mockRestore();
});

async function renderList(account: AuthUser = EMILY) {
  store = setupStore({ auth: { status: 'signedIn', user: account } });
  await render(
    <Provider store={store}>
      <FavouritesList onPressItem={onPressItem} onExplore={onExplore} />
    </Provider>
  );
}
const hydrated = () => waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));
/** Discovery IDs of the cards on screen, top to bottom (each card's test ID carries its key). */
const shownIds = () =>
  screen
    .queryAllByTestId(/^favourites-list-card-[a-z]+-[\d-]+$/)
    .map((card) => String(card.props.testID).replace('favourites-list-card-', ''));
const card = (item: DiscoveryItem) => screen.getByTestId(`favourites-list-card-${item.id}`);
const heart = (item: DiscoveryItem) => screen.getByTestId(`favourites-list-card-${item.id}-favourite`);

describe('FavouritesList — saved items', () => {
  it('shows the empty state (with Explore) once a user with no favourites is loaded', async () => {
    await renderList();
    await hydrated();

    const empty = screen.getByTestId('favourites-list-empty');
    expect(within(empty).getByText(FAVOURITES_EMPTY_TITLE)).toBeOnTheScreen();
    expect(within(empty).getByText(FAVOURITES_EMPTY_MESSAGE)).toBeOnTheScreen();
    expect(within(empty).getByRole('button', { name: 'Explore' })).toBeEnabled();
    expect(shownIds()).toEqual([]);
  });

  it('shows a saved news item', async () => {
    await storeFavourites(1, [entry(NEWS, '2026-12-14T08:00:00.000Z')]);
    await renderList();

    expect(await screen.findByRole('button', { name: new RegExp(`^News: ${NEWS.title}`) })).toBeOnTheScreen();
    expect(shownIds()).toEqual([NEWS.id]);
    expect(screen.queryByTestId('favourites-list-empty')).not.toBeOnTheScreen();
  });

  it('shows a saved APOD item', async () => {
    await storeFavourites(1, [entry(APOD, '2026-12-14T08:00:00.000Z')]);
    await renderList();

    expect(await screen.findByRole('button', { name: new RegExp(`^APOD: ${APOD.title}`) })).toBeOnTheScreen();
    expect(shownIds()).toEqual([APOD.id]);
  });

  it('shows news and APOD favourites together, newest saved first, keyed by discovery ID', async () => {
    // Stored in a different order from savedAt, to prove the list follows savedAt.
    await storeFavourites(1, [
      entry(NEWS, '2026-12-14T08:00:00.000Z'),
      entry(VIDEO, '2026-12-14T11:00:00.000Z'),
      entry(APOD, '2026-12-14T10:00:00.000Z'),
      entry(NEWS_2, '2026-12-14T09:00:00.000Z'),
    ]);
    await renderList();
    await hydrated();

    expect(shownIds()).toEqual([VIDEO.id, APOD.id, NEWS_2.id, NEWS.id]);
    expect(shownIds()).toEqual(selectFavourites(store.getState()).map((item) => item.id));
    expect(screen.getByTestId('favourites-list-count')).toHaveTextContent(getSavedCountLabel(4));
  });

  it('a newly saved item goes to the top', async () => {
    await storeFavourites(1, [entry(NEWS, '2026-12-14T08:00:00.000Z')]);
    await renderList();
    await hydrated();

    await act(async () => {
      store.dispatch(toggleFavourite(APOD, '2026-12-14T12:00:00.000Z'));
    });

    expect(shownIds()).toEqual([APOD.id, NEWS.id]);
  });

  it('every card shows its heart as selected', async () => {
    await storeFavourites(1, [entry(NEWS, '2026-12-14T08:00:00.000Z'), entry(APOD, '2026-12-14T09:00:00.000Z')]);
    await renderList();
    await hydrated();

    expect(heart(NEWS)).toBeSelected();
    expect(heart(APOD)).toBeSelected();
    expect(heart(NEWS)).toHaveAccessibleName(`Remove "${NEWS.title}" from favourites`);
  });
});

describe('FavouritesList — removal', () => {
  beforeEach(async () => {
    await storeFavourites(1, [
      entry(NEWS, '2026-12-14T08:00:00.000Z'),
      entry(APOD, '2026-12-14T10:00:00.000Z'),
      entry(NEWS_2, '2026-12-14T09:00:00.000Z'),
    ]);
    await renderList();
    await hydrated();
  });

  it('the heart removes the item immediately; the rest keep their order', async () => {
    expect(shownIds()).toEqual([APOD.id, NEWS_2.id, NEWS.id]);

    await fireEvent.press(heart(NEWS_2));

    expect(shownIds()).toEqual([APOD.id, NEWS.id]);
    expect(screen.queryByText(NEWS_2.title)).not.toBeOnTheScreen();
    expect(screen.getByTestId('favourites-list-count')).toHaveTextContent(getSavedCountLabel(2));
    expect(selectFavourites(store.getState()).map((item) => item.id)).toEqual([APOD.id, NEWS.id]);
  });

  it('removing the last favourite shows the empty state', async () => {
    await fireEvent.press(heart(APOD));
    await fireEvent.press(heart(NEWS_2));
    await fireEvent.press(heart(NEWS));

    expect(shownIds()).toEqual([]);
    expect(screen.getByText(FAVOURITES_EMPTY_TITLE)).toBeOnTheScreen();
    expect(screen.queryByTestId('favourites-list-count')).not.toBeOnTheScreen();
  });

  it('the removal is persisted for the signed-in user (T27 listener)', async () => {
    await fireEvent.press(heart(APOD));

    await waitFor(async () => {
      const stored = JSON.parse((await AsyncStorage.getItem('orbitly.favourites.v1.1')) ?? '[]') as FavouriteEntry[];
      expect(stored.map((saved) => saved.item.id).sort()).toEqual([NEWS.id, NEWS_2.id].sort());
    });
  });

  it('pressing a card opens that item (onPressItem), not the heart', async () => {
    await fireEvent.press(card(APOD));

    expect(onPressItem).toHaveBeenCalledTimes(1);
    expect(onPressItem).toHaveBeenCalledWith(APOD);
    expect(shownIds()).toContain(APOD.id); // still saved
  });

  it('pressing the heart never opens the item', async () => {
    await fireEvent.press(heart(APOD));

    expect(onPressItem).not.toHaveBeenCalled();
  });
});

describe('FavouritesList — empty state and loading', () => {
  it('Explore calls onExplore', async () => {
    await renderList();
    await hydrated();

    await fireEvent.press(screen.getByRole('button', { name: 'Explore' }));

    expect(onExplore).toHaveBeenCalledTimes(1);
  });

  it('shows a loading state, never "No favourites yet", until the saved list is loaded', async () => {
    let finishRead: (value: string | null) => void = () => undefined;
    interceptNextRead(
      'orbitly.favourites.v1.1',
      () =>
        new Promise((resolve) => {
          finishRead = resolve;
        })
    );
    await renderList();

    expect(screen.getByTestId('favourites-list-loading')).toBeOnTheScreen();
    expect(screen.queryByText(FAVOURITES_EMPTY_TITLE)).not.toBeOnTheScreen();
    expect(shownIds()).toEqual([]);

    await act(async () => finishRead(JSON.stringify([entry(NEWS, '2026-12-14T08:00:00.000Z')])));

    await waitFor(() => expect(shownIds()).toEqual([NEWS.id]));
    expect(screen.queryByTestId('favourites-list-loading')).not.toBeOnTheScreen();
    expect(screen.queryByText(FAVOURITES_EMPTY_TITLE)).not.toBeOnTheScreen();
  });

  it('says the favourites could not be read (not "none saved") after a storage error', async () => {
    interceptNextRead('orbitly.favourites.v1.1', () => Promise.reject(new Error('disk unavailable')));
    await renderList();
    await hydrated();

    expect(screen.getByText(FAVOURITES_UNREADABLE_TITLE)).toBeOnTheScreen();
    expect(screen.queryByText(FAVOURITES_EMPTY_TITLE)).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Explore' })).toBeOnTheScreen();
  });
});

describe('FavouritesList — users', () => {
  it('shows only the signed-in user’s favourites, and switches with the user', async () => {
    await storeFavourites(1, [entry(NEWS, '2026-12-14T08:00:00.000Z')]);
    await storeFavourites(2, [entry(APOD, '2026-12-14T09:00:00.000Z')]);
    await renderList(EMILY);
    await waitFor(() => expect(shownIds()).toEqual([NEWS.id]));

    await act(async () => {
      store.dispatch(signedOut());
      store.dispatch(signedIn(MICHAEL));
    });

    await waitFor(() => expect(shownIds()).toEqual([APOD.id]));
    expect(screen.queryByText(NEWS.title)).not.toBeOnTheScreen();
  });

  it('shows nothing of the previous user while the next user’s list loads', async () => {
    await storeFavourites(1, [entry(NEWS, '2026-12-14T08:00:00.000Z')]);
    await renderList(EMILY);
    await waitFor(() => expect(shownIds()).toEqual([NEWS.id]));
    interceptNextRead('orbitly.favourites.v1.2', () => new Promise(() => undefined)); // Michael's read hangs

    await act(async () => {
      store.dispatch(signedOut());
      store.dispatch(signedIn(MICHAEL));
    });

    expect(shownIds()).toEqual([]);
    expect(screen.getByTestId('favourites-list-loading')).toBeOnTheScreen();
  });
});

describe('FavouritesList — no network', () => {
  it('makes no request, and shows the saved items while the network is unavailable', async () => {
    await storeFavourites(1, [entry(NEWS, '2026-12-14T08:00:00.000Z'), entry(APOD, '2026-12-14T09:00:00.000Z')]);
    await renderList();
    await hydrated();

    await fireEvent.press(heart(NEWS));
    await fireEvent.press(card(APOD));

    expect(shownIds()).toEqual([APOD.id]);
    expect(fetchSpy).not.toHaveBeenCalled(); // neither Spaceflight News nor APOD (nor anything else)
    expect(store.getState().api.queries).toEqual({}); // no RTK Query subscription either
  });
});

describe('getSavedCountLabel', () => {
  it('counts saved items', () => {
    expect(getSavedCountLabel(1)).toBe('1 saved item · newest first');
    expect(getSavedCountLabel(3)).toBe('3 saved items · newest first');
  });
});
