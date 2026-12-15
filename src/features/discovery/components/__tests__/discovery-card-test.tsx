import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { Provider } from 'react-redux';

import { Colors, DefaultColorScheme, TouchTarget } from '@/constants/theme';
import { apodImageCurrent, apodVideoCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import {
  DiscoveryCard,
  getDiscoveryCardLabel,
  getSourceLabel,
  type DiscoveryCardProps,
} from '@/features/discovery/components/discovery-card';
import { normalizeApod, normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import {
  selectFavouritesHydrated,
  selectIsFavourite,
  toggleFavourite,
} from '@/features/favourites/favourites-slice';
import { setupStore, type AppStore } from '@/store';
import { formatDate } from '@/utils/format-date';

// Realistic items: real API responses (T20 fixtures) run through the real normalisers.
function normalized(item: DiscoveryItem | null): DiscoveryItem {
  if (!item) {
    throw new Error('fixture did not normalise');
  }
  return item;
}
const newsItem = normalized(normalizeNewsArticle(newsArticlesPage.results[0]));
const apodImage = normalized(normalizeApod(apodImageCurrent));
const apodVideo = normalized(normalizeApod(apodVideoCurrent));

const palette = Colors[DefaultColorScheme];

// Since T28 the card reads its favourite state from the real store (signed-in user, empty storage).
let store: AppStore;

beforeEach(async () => {
  await AsyncStorage.clear();
  store = setupStore({
    auth: {
      status: 'signedIn',
      user: { id: 1, username: 'emilys', firstName: 'Emily', lastName: 'Johnson', email: 'e@x.com', image: '' },
    },
  });
});

const withStore = (element: ReactElement) => <Provider store={store}>{element}</Provider>;
const renderCard = (props: Partial<DiscoveryCardProps> = {}) =>
  render(withStore(<DiscoveryCard item={newsItem} onPress={jest.fn()} {...props} />));

/** The card's own button (opens Details); the heart is a separate button. */
const cardButton = () => screen.getByTestId('discovery-card');
const heartButton = () => screen.getByTestId('discovery-card-favourite');

/** Waits until the user's favourites are loaded, then optionally saves `saved`. */
async function favouritesReady(saved?: DiscoveryItem) {
  await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));
  if (saved) {
    await act(async () => {
      store.dispatch(toggleFavourite(saved));
    });
  }
}

describe('DiscoveryCard', () => {
  it('renders the title, the summary and, for news, the publisher and date', async () => {
    await renderCard();

    expect(screen.getByText('What’s Happening in Space Policy December 13-19, 2026')).toBeOnTheScreen();
    expect(screen.getByText(newsItem.summary)).toBeOnTheScreen();
    // Timestamps are shown as the local calendar date (formatDate), after the publisher.
    expect(screen.getByText(`SpacePolicyOnline.com · ${formatDate(newsItem.publishedAt)}`)).toBeOnTheScreen();
  });

  it('limits the title and summary to three lines each', async () => {
    await renderCard();

    expect(screen.getByText(newsItem.title)).toHaveProp('numberOfLines', 3);
    expect(screen.getByText(newsItem.summary)).toHaveProp('numberOfLines', 3);
  });

  it.each([
    ['a news article', newsItem, 'News'],
    ['an APOD image', apodImage, 'APOD'],
    ['an APOD video', apodVideo, 'APOD video'],
  ])('shows the source badge for %s', async (_name, item, label) => {
    await renderCard({ item });

    // Queried inside the badge: its text content also includes the Feather icon's glyph character.
    expect(within(screen.getByTestId('discovery-card-source')).getByText(label)).toBeOnTheScreen();
    expect(getSourceLabel(item)).toBe(label);
  });

  it('shows the APOD date only (no repeated "NASA APOD" publisher), as a calendar date', async () => {
    await renderCard({ item: apodImage });

    expect(screen.getByText('13 Dec 2026')).toBeOnTheScreen();
    expect(screen.queryByText(/NASA APOD/)).toBeNull();
  });

  it('marks videos on the thumbnail, and not other items', async () => {
    await renderCard({ item: apodVideo });
    expect(screen.getByTestId('discovery-card-video')).toBeOnTheScreen();

    await renderCard({ item: apodImage });
    expect(screen.queryByTestId('discovery-card-video')).toBeNull();
  });

  describe('image', () => {
    it('shows the item image with list-safe settings', async () => {
      await renderCard({ item: apodVideo });

      const image = screen.getByTestId('discovery-card-image');
      // A video shows its still frame (from the normaliser), never the video page.
      expect(image).toHaveProp('source', [
        expect.objectContaining({
          uri: 'https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/SolarWindSounds_Parker_first_frame.jpg',
        }),
      ]);
      expect(image).toHaveProp('recyclingKey', apodVideo.id);
      expect(image).toHaveProp('contentFit', 'cover');
      // T34: kept on disk (and in memory) so a picture seen online can be shown again offline.
      expect(image).toHaveProp('cachePolicy', 'memory-disk');
      expect(screen.queryByTestId('discovery-card-image-fallback')).toBeNull();
    });

    it('shows a placeholder with the source icon when imageUrl is null', async () => {
      await renderCard({ item: { ...newsItem, imageUrl: null } });

      expect(screen.getByTestId('discovery-card-image-fallback')).toBeOnTheScreen();
      expect(screen.queryByTestId('discovery-card-image')).toBeNull();
      // The placeholder keeps the card layout (same 16:9 media area).
      const media = screen.getByTestId('discovery-card-image-fallback').parent;
      expect(StyleSheet.flatten(media?.props.style)).toMatchObject({ aspectRatio: 16 / 9 });
    });

    it('switches to the placeholder when the image fails to load', async () => {
      await renderCard({ item: apodImage });

      await fireEvent(screen.getByTestId('discovery-card-image'), 'error', {
        nativeEvent: { error: 'Failed to load the image' },
      });

      expect(screen.getByTestId('discovery-card-image-fallback')).toBeOnTheScreen();
      expect(screen.queryByTestId('discovery-card-image')).toBeNull();
    });

    it('tries the image again when the card is reused for another item', async () => {
      await renderCard({ item: apodImage });
      await fireEvent(screen.getByTestId('discovery-card-image'), 'error', { nativeEvent: { error: 'offline' } });
      expect(screen.getByTestId('discovery-card-image-fallback')).toBeOnTheScreen();

      await screen.rerender(withStore(<DiscoveryCard item={newsItem} onPress={jest.fn()} />));

      expect(screen.getByTestId('discovery-card-image')).toHaveProp('source', [
        expect.objectContaining({ uri: newsItem.imageUrl }),
      ]);
    });

    it('shows the placeholder when a card whose image failed is reused for an item without an image', async () => {
      await renderCard({ item: apodImage });
      await fireEvent(screen.getByTestId('discovery-card-image'), 'error', { nativeEvent: { error: 'offline' } });

      await screen.rerender(withStore(<DiscoveryCard item={{ ...newsItem, imageUrl: null }} onPress={jest.fn()} />));

      expect(screen.getByTestId('discovery-card-image-fallback')).toBeOnTheScreen();
      expect(screen.queryByTestId('discovery-card-image')).toBeNull();
    });
  });

  describe('favourite button (T28)', () => {
    it('shows an outline heart button ("Add …") and a plain card label when not saved', async () => {
      await renderCard();
      await favouritesReady();

      expect(heartButton()).toHaveAccessibleName(`Add "${newsItem.title}" to favourites`);
      expect(heartButton()).not.toBeSelected();
      expect(cardButton()).not.toHaveAccessibleName(/favourites/);
    });

    it('shows the selected heart ("Remove …") and "In favourites" in the card label when saved', async () => {
      await renderCard();
      await favouritesReady(newsItem);

      expect(heartButton()).toHaveAccessibleName(`Remove "${newsItem.title}" from favourites`);
      expect(heartButton()).toBeSelected();
      expect(heartButton()).toHaveStyle({ backgroundColor: palette.primary });
      expect(cardButton()).toHaveAccessibleName(/In favourites$/);
    });

    it('toggles the favourite when the heart is pressed, without opening Details', async () => {
      const onPress = jest.fn();
      await renderCard({ onPress });
      await favouritesReady();

      await fireEvent.press(heartButton());
      expect(selectIsFavourite(newsItem.id)(store.getState())).toBe(true);
      expect(heartButton()).toBeSelected();

      await fireEvent.press(heartButton());
      expect(selectIsFavourite(newsItem.id)(store.getState())).toBe(false);
      expect(heartButton()).not.toBeSelected();
      expect(onPress).not.toHaveBeenCalled();
    });

    it('follows favourite changes made elsewhere (the store), immediately', async () => {
      await renderCard();
      await favouritesReady();

      await act(async () => {
        store.dispatch(toggleFavourite(newsItem));
      });

      expect(heartButton()).toBeSelected();
      expect(cardButton()).toHaveAccessibleName(/In favourites$/);
    });

    it('keeps the heart outside the card button: two separate accessible controls', async () => {
      await renderCard();

      expect(within(cardButton()).queryByTestId('discovery-card-favourite')).toBeNull();
      expect(screen.getAllByRole('button')).toHaveLength(2);
      expect(heartButton()).toHaveStyle({ minWidth: TouchTarget, minHeight: TouchTarget });
    });

    it('draws the unsaved heart on a dark backdrop so it is visible over any image', async () => {
      await renderCard();
      await favouritesReady();

      expect(heartButton()).toHaveStyle({ backgroundColor: palette.overlay });
    });
  });

  describe('interaction and accessibility', () => {
    it('calls onPress once when the card is pressed', async () => {
      const onPress = jest.fn();
      await renderCard({ onPress });

      await fireEvent.press(cardButton());

      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it('the card is one button with a descriptive label and hint', async () => {
      await renderCard();
      await favouritesReady(newsItem);

      const card = screen.getByRole('button', {
        name: `News: What’s Happening in Space Policy December 13-19, 2026. SpacePolicyOnline.com. ${formatDate(
          newsItem.publishedAt
        )}. In favourites`,
      });
      expect(card).toHaveProp('accessibilityHint', 'Opens the details');
      expect(card).toBe(cardButton());
    });

    it('labels APOD items with their source and date', () => {
      expect(getDiscoveryCardLabel(apodVideo, false)).toBe('APOD video: Parker: Sounds of the Solar Wind. 6 Dec 2026');
    });

    it('keeps the image and icons out of the accessibility tree (the card label describes them)', async () => {
      await renderCard({ item: apodVideo });

      expect(screen.getByTestId('discovery-card-image')).toHaveProp('accessible', false);
      expect(screen.queryByRole('image')).toBeNull();
    });

    it('meets the 48 dp minimum touch target', async () => {
      await renderCard();

      expect(cardButton()).toHaveStyle({ minHeight: TouchTarget });
    });

    it('uses theme colours for the badge', async () => {
      await renderCard();

      expect(screen.getByText('News')).toHaveStyle({ color: palette.accent });
    });
  });

  describe('optional information', () => {
    it('renders without a date, summary or image', async () => {
      const sparse: DiscoveryItem = { ...newsItem, publishedAt: null, summary: '', imageUrl: null };
      await renderCard({ item: sparse });

      expect(screen.getByText(sparse.title)).toBeOnTheScreen();
      // Publisher only, no dangling separator.
      expect(screen.getByText('SpacePolicyOnline.com')).toBeOnTheScreen();
      expect(screen.queryByText(/·/)).toBeNull();
      expect(screen.getByRole('button', { name: `News: ${sparse.title}. SpacePolicyOnline.com` })).toBeOnTheScreen();
    });

    it('hides the meta line entirely for an APOD without a valid date', async () => {
      const undated: DiscoveryItem = { ...apodImage, publishedAt: null, summary: '' };
      await renderCard({ item: undated });

      expect(screen.getByText(undated.title)).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: `APOD: ${undated.title}` })).toBeOnTheScreen();
    });

    it('ignores an unparseable date instead of showing it', async () => {
      await renderCard({ item: { ...newsItem, publishedAt: 'not a date' } });

      expect(screen.queryByText(/not a date/)).toBeNull();
      expect(screen.getByText('SpacePolicyOnline.com')).toBeOnTheScreen();
    });
  });
});
