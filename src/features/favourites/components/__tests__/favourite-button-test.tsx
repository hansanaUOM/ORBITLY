import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';

import { Colors, DefaultColorScheme, Opacity, TouchTarget } from '@/constants/theme';
import { signedOut } from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { apodImageCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { normalizeApod, normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { FavouriteButton, getFavouriteButtonLabel } from '@/features/favourites/components/favourite-button';
import { selectFavourites, selectFavouritesHydrated, toggleFavourite } from '@/features/favourites/favourites-slice';
import { setupStore, type AppStore } from '@/store';
import { interceptNextRead } from '@/test-utils/async-storage';

// Real store with the real T27 slice and persistence listener; AsyncStorage is the official mock.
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
const palette = Colors[DefaultColorScheme];

let store: AppStore;

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

const signedInStore = () => setupStore({ auth: { status: 'signedIn', user: EMILY } });
const renderButton = (item: DiscoveryItem, appearance?: 'plain' | 'overlay') =>
  render(
    <Provider store={store}>
      <FavouriteButton item={item} appearance={appearance} />
    </Provider>
  );
const button = () => screen.getByTestId('favourite-button');
const hydrated = () => waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));

describe.each([
  ['news article', NEWS],
  ['APOD', APOD],
])('FavouriteButton — %s', (_kind, item) => {
  beforeEach(() => {
    store = signedInStore();
  });

  it('shows the unsaved (outline) state with an "Add" label', async () => {
    await renderButton(item);
    await hydrated();

    expect(button()).toHaveAccessibleName(`Add "${item.title}" to favourites`);
    expect(button()).not.toBeSelected();
    expect(button()).toBeEnabled();
    expect(button()).not.toHaveStyle({ backgroundColor: palette.primary });
  });

  it('saves the full item when pressed, and shows the selected (filled) state with a "Remove" label', async () => {
    await renderButton(item);
    await hydrated();

    await fireEvent.press(button());

    expect(selectFavourites(store.getState())).toEqual([item]);
    expect(button()).toBeSelected();
    expect(button()).toHaveAccessibleName(`Remove "${item.title}" from favourites`);
    expect(button()).toHaveStyle({ backgroundColor: palette.primary });
  });

  it('removes the item when pressed again', async () => {
    await renderButton(item);
    await hydrated();

    await fireEvent.press(button());
    await fireEvent.press(button());

    expect(selectFavourites(store.getState())).toEqual([]);
    expect(button()).not.toBeSelected();
    expect(button()).toHaveAccessibleName(`Add "${item.title}" to favourites`);
  });

  it('has a touch target of at least 48 dp', async () => {
    await renderButton(item);

    expect(button()).toHaveStyle({ minWidth: TouchTarget, minHeight: TouchTarget });
  });

  it('is persisted by the T27 listener under the signed-in user’s key', async () => {
    await renderButton(item);
    await hydrated();

    await fireEvent.press(button());

    await waitFor(async () => {
      const raw = await AsyncStorage.getItem('orbitly.favourites.v1.1');
      expect(JSON.parse(raw ?? '[]')).toEqual([{ item, savedAt: expect.any(String) }]);
    });
  });
});

describe('FavouriteButton — loading and signed out', () => {
  it('is disabled (dimmed, not selected) until the favourites are loaded, then usable', async () => {
    let finishRead: (value: string | null) => void = () => undefined;
    interceptNextRead(
      'orbitly.favourites.v1.1',
      () =>
        new Promise((resolve) => {
          finishRead = resolve;
        })
    );
    store = signedInStore();
    await renderButton(NEWS);

    expect(button()).toBeDisabled();
    expect(button()).not.toBeSelected();
    expect(button()).toHaveStyle({ opacity: Opacity.disabled });
    expect(button()).toHaveProp('accessibilityHint', 'Your favourites are still loading');
    await fireEvent.press(button()); // ignored by the disabled button: nothing is dispatched
    expect(selectFavourites(store.getState())).toEqual([]);

    await act(async () => finishRead(JSON.stringify([{ item: NEWS, savedAt: '2026-12-14T08:00:00.000Z' }])));

    await waitFor(() => expect(button()).toBeEnabled());
    expect(button()).toBeSelected(); // the stored favourite, now loaded
    expect(button()).not.toHaveProp('accessibilityHint', 'Your favourites are still loading');
  });

  it('is disabled while signed out', async () => {
    store = signedInStore();
    store.dispatch(signedOut());
    await renderButton(NEWS);

    expect(button()).toBeDisabled();
  });
});

describe('FavouriteButton — appearance and shared state', () => {
  beforeEach(() => {
    store = signedInStore();
  });

  it('draws an unsaved heart over images on a dark backdrop; a saved one is the filled circle', async () => {
    await renderButton(NEWS, 'overlay');
    await hydrated();
    expect(button()).toHaveStyle({ backgroundColor: palette.overlay });

    await fireEvent.press(button());

    expect(button()).toHaveStyle({ backgroundColor: palette.primary });
  });

  it('every button for the same item updates together', async () => {
    await render(
      <Provider store={store}>
        <FavouriteButton item={NEWS} testID="one" />
        <FavouriteButton item={NEWS} testID="two" />
        <FavouriteButton item={APOD} testID="other" />
      </Provider>
    );
    await hydrated();

    await fireEvent.press(screen.getByTestId('one'));

    expect(screen.getByTestId('two')).toBeSelected();
    expect(screen.getByTestId('other')).not.toBeSelected();
    await act(async () => {
      store.dispatch(toggleFavourite(NEWS));
    });
    expect(screen.getByTestId('one')).not.toBeSelected();
    expect(screen.getByTestId('two')).not.toBeSelected();
  });
});

describe('getFavouriteButtonLabel', () => {
  it('says what pressing will do', () => {
    expect(getFavouriteButtonLabel('Moon', false)).toBe('Add "Moon" to favourites');
    expect(getFavouriteButtonLabel('Moon', true)).toBe('Remove "Moon" from favourites');
  });
});
