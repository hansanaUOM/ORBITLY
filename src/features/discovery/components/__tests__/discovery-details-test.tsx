import AsyncStorage from '@react-native-async-storage/async-storage';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';

import { Colors, DefaultColorScheme } from '@/constants/theme';
import { apodImageCurrent, apodVideoCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { DiscoveryDetails, OPEN_LINK_ERROR } from '@/features/discovery/components/discovery-details';
import { DISCOVERY_IMAGE_CACHE_POLICY } from '@/features/discovery/components/discovery-image';
import { DiscoveryItemView } from '@/features/discovery/components/discovery-item-view';
import { normalizeApod, normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { AppErrorMessages } from '@/services/api/app-error';
import { setupStore } from '@/store';
import { formatDate } from '@/utils/format-date';

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  WebBrowserResultType: { OPENED: 'opened', CANCEL: 'cancel', DISMISS: 'dismiss', LOCKED: 'locked' },
}));
const openBrowserAsync = WebBrowser.openBrowserAsync as jest.MockedFunction<typeof WebBrowser.openBrowserAsync>;

// Realistic items: real API responses through the real normalisers.
const asItem = (item: DiscoveryItem | null): DiscoveryItem => {
  if (!item) throw new Error('fixture did not normalise');
  return item;
};
const NEWS = asItem(normalizeNewsArticle(newsArticlesPage.results[1])); // NASA, Artemis Accords
const APOD = asItem(normalizeApod(apodImageCurrent));
const VIDEO = asItem(normalizeApod(apodVideoCurrent));
const palette = Colors[DefaultColorScheme];

// Since T28 Details includes the favourite button, which reads the (signed-in) favourites state.
const renderWithStore = (element: ReactElement) =>
  render(
    <Provider
      store={setupStore({
        auth: {
          status: 'signedIn',
          user: { id: 1, username: 'emilys', firstName: 'Emily', lastName: 'Johnson', email: 'e@x.com', image: '' },
        },
      })}>
      {element}
    </Provider>
  );

beforeEach(async () => {
  await AsyncStorage.clear();
});

beforeEach(() => {
  openBrowserAsync.mockReset();
  openBrowserAsync.mockResolvedValue({ type: WebBrowser.WebBrowserResultType.OPENED });
});

describe('DiscoveryDetails — news', () => {
  it('shows the title, source/publisher, date, author and the full summary (never truncated)', async () => {
    await renderWithStore(<DiscoveryDetails item={NEWS} />);

    expect(screen.getByRole('header', { name: NEWS.title })).toBeOnTheScreen();
    expect(screen.getByText('News · NASA')).toBeOnTheScreen();
    expect(screen.getByText(formatDate(NEWS.publishedAt) ?? '')).toBeOnTheScreen();
    expect(screen.getByText('By NASA')).toBeOnTheScreen();
    const summary = screen.getByTestId('discovery-details-summary');
    expect(summary).toHaveTextContent(NEWS.summary);
    expect(summary).not.toHaveProp('numberOfLines');
    expect(screen.getByRole('header', { name: NEWS.title })).not.toHaveProp('numberOfLines');
  });

  it('shows the article image', async () => {
    await renderWithStore(<DiscoveryDetails item={NEWS} />);

    expect(screen.getByTestId('discovery-details-image')).toHaveProp('source', [
      expect.objectContaining({ uri: NEWS.imageUrl }),
    ]);
    // T34: the same disk cache as the cards, so a picture seen online can be shown offline.
    expect(screen.getByTestId('discovery-details-image')).toHaveProp('cachePolicy', DISCOVERY_IMAGE_CACHE_POLICY);
    expect(DISCOVERY_IMAGE_CACHE_POLICY).toBe('memory-disk');
  });

  it('opens "Read full article" in the in-app browser with the article URL', async () => {
    await renderWithStore(<DiscoveryDetails item={NEWS} />);

    const button = screen.getByRole('button', { name: 'Read full article' });
    expect(button).toHaveProp('accessibilityHint', 'Opens www.nasa.gov in the in-app browser');
    await fireEvent.press(button);

    expect(openBrowserAsync).toHaveBeenCalledTimes(1);
    expect(openBrowserAsync).toHaveBeenCalledWith(
      'https://www.nasa.gov/news-release/kazakhstan-joins-artemis-accords-as-nasa-reaches-record-signing-year/',
      { toolbarColor: palette.surface, controlsColor: palette.primary, dismissButtonStyle: 'close' }
    );
    expect(screen.queryByText(OPEN_LINK_ERROR)).toBeNull();
  });
});

describe('DiscoveryDetails — APOD', () => {
  it('shows the title, date, credit and the full explanation', async () => {
    await renderWithStore(<DiscoveryDetails item={APOD} />);

    expect(screen.getByRole('header', { name: 'Geminid Meteors over MAGIC Telescopes' })).toBeOnTheScreen();
    expect(screen.getByText('APOD')).toBeOnTheScreen();
    expect(screen.getByText('13 Dec 2026')).toBeOnTheScreen();
    expect(screen.getByText('Credit: Marcin Rosadziński')).toBeOnTheScreen();
    // The whole explanation, as plain text, up to its last sentence.
    const summary = screen.getByTestId('discovery-details-summary');
    expect(summary).toHaveTextContent(/^What's crashing into Earth's atmosphere\?/);
    expect(summary).toHaveTextContent(/Tomorrow's picture: wings beyond wings$/);
    expect(summary).not.toHaveTextContent(/<a |<strong>/);
    expect(screen.queryByTestId('discovery-details-video-note')).toBeNull();
  });

  it('opens "Open on NASA" with the APOD permalink', async () => {
    await renderWithStore(<DiscoveryDetails item={APOD} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Open on NASA' }));

    expect(openBrowserAsync).toHaveBeenCalledWith(apodImageCurrent.permalink, expect.any(Object));
  });

  it('shows a video as its still frame with a play marker and a note, never the page URL as an image', async () => {
    await renderWithStore(<DiscoveryDetails item={VIDEO} />);

    const image = screen.getByTestId('discovery-details-image');
    expect(image).toHaveProp('source', [expect.objectContaining({ uri: VIDEO.imageUrl })]);
    expect(VIDEO.imageUrl).toMatch(/\.jpg$/);
    expect(image.props.source[0].uri).not.toBe(apodVideoCurrent.permalink);
    expect(screen.getByTestId('discovery-details-video')).toBeOnTheScreen();
    expect(screen.getByText('This picture of the day is a video. Open it on NASA to watch it.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Open on NASA' })).toBeOnTheScreen();
  });
});

describe('DiscoveryDetails — images and optional fields', () => {
  it('shows the placeholder when there is no image', async () => {
    await renderWithStore(<DiscoveryDetails item={{ ...NEWS, imageUrl: null }} />);

    expect(screen.getByTestId('discovery-details-image-fallback')).toBeOnTheScreen();
    expect(screen.queryByTestId('discovery-details-image')).toBeNull();
  });

  it('switches to the placeholder when the image fails to load', async () => {
    await renderWithStore(<DiscoveryDetails item={APOD} />);

    await fireEvent(screen.getByTestId('discovery-details-image'), 'error', { nativeEvent: { error: 'offline' } });

    expect(screen.getByTestId('discovery-details-image-fallback')).toBeOnTheScreen();
    // T34: an image that can't load (e.g. offline, never cached) never hides the item's text.
    expect(screen.getByRole('header', { name: APOD.title })).toBeOnTheScreen();
    expect(screen.getByText(APOD.summary.slice(0, 40), { exact: false })).toBeOnTheScreen();
  });

  it('handles a missing date, credit and summary', async () => {
    await renderWithStore(<DiscoveryDetails item={{ ...NEWS, publishedAt: null, credit: undefined, summary: '' }} />);

    expect(screen.getByRole('header', { name: NEWS.title })).toBeOnTheScreen();
    expect(screen.getByText('No summary is available for this item.')).toBeOnTheScreen();
    expect(screen.queryByText(/^By /)).toBeNull();
  });
});

describe('DiscoveryDetails — external link safety', () => {
  it.each([null, 'http://www.nasa.gov/insecure', 'javascript:alert(1)', 'intent://x#Intent;end'])(
    'shows no link button for an unsafe or missing URL (%p)',
    async (externalUrl) => {
      await renderWithStore(<DiscoveryDetails item={{ ...NEWS, externalUrl }} />);

      expect(screen.queryByRole('button', { name: 'Read full article' })).toBeNull();
      expect(screen.getByText('No web page is available for this item.')).toBeOnTheScreen();
      expect(openBrowserAsync).not.toHaveBeenCalled();
    }
  );

  it('shows an error (and does not crash) when the browser cannot be opened', async () => {
    openBrowserAsync.mockRejectedValue(new Error('No browser installed'));
    await renderWithStore(<DiscoveryDetails item={NEWS} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Read full article' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(OPEN_LINK_ERROR);
    expect(screen.getByRole('button', { name: 'Read full article' })).toBeEnabled();
  });

  it('reports failure when the browser is locked, and clears it after a successful retry', async () => {
    openBrowserAsync.mockResolvedValueOnce({ type: WebBrowser.WebBrowserResultType.LOCKED });
    await renderWithStore(<DiscoveryDetails item={APOD} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Open on NASA' }));
    expect(await screen.findByText(OPEN_LINK_ERROR)).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Open on NASA' }));
    await waitFor(() => expect(screen.queryByText(OPEN_LINK_ERROR)).toBeNull());
    expect(openBrowserAsync).toHaveBeenCalledTimes(2);
  });
});

describe('DiscoveryDetails — favourite button (T28)', () => {
  it.each([
    ['news', NEWS],
    ['APOD', APOD],
  ])('shows a working heart beside the %s title, acting on this exact item', async (_kind, item) => {
    await renderWithStore(<DiscoveryDetails item={item} />);
    const heart = screen.getByTestId('discovery-details-favourite');
    expect(heart).toHaveAccessibleName(`Add "${item.title}" to favourites`);

    await waitFor(() => expect(heart).toBeEnabled()); // favourites loaded
    await fireEvent.press(heart);

    expect(screen.getByTestId('discovery-details-favourite')).toBeSelected();
    expect(screen.getByTestId('discovery-details-favourite')).toHaveAccessibleName(
      `Remove "${item.title}" from favourites`
    );
    expect(openBrowserAsync).not.toHaveBeenCalled(); // no other action triggered
  });
});

describe('DiscoveryItemView (screen states)', () => {
  const onBack = jest.fn();
  beforeEach(() => onBack.mockReset());

  it('renders a ready item in a scrollable screen, so long content is reachable', async () => {
    await renderWithStore(<DiscoveryItemView state={{ status: 'ready', item: APOD, origin: 'cache' }} onBack={onBack} />);

    expect(screen.getByTestId('discovery-details')).toBeOnTheScreen();
    // Screen's scrollable mode wraps the content in a ScrollView.
    expect(screen.getByTestId('discovery-details').parent?.parent?.type).toBe('RCTScrollView');
  });

  it.each([
    ['loading', { status: 'loading' } as const],
    ['error', { status: 'error', error: { kind: 'network', message: AppErrorMessages.network }, retry: jest.fn() } as const],
    ['not found', { status: 'not-found', reason: 'missing' } as const],
  ])('shows no favourite button in the %s state (there is no resolved item yet)', async (_name, state) => {
    await renderWithStore(<DiscoveryItemView state={state} onBack={onBack} />);

    expect(screen.queryByTestId('discovery-details-favourite')).toBeNull();
    expect(screen.queryByRole('button', { name: /favourites/ })).toBeNull();
  });

  it('shows the loading state', async () => {
    await renderWithStore(<DiscoveryItemView state={{ status: 'loading' }} onBack={onBack} />);

    expect(screen.getByRole('progressbar', { name: 'Loading details…' })).toBeOnTheScreen();
  });

  it('shows a friendly error with Retry wired to the given retry', async () => {
    const retry = jest.fn();
    await render(
      <DiscoveryItemView
        state={{ status: 'error', error: { kind: 'network', message: AppErrorMessages.network }, retry }}
        onBack={onBack}
      />
    );

    expect(screen.getByRole('alert')).toHaveTextContent(`Couldn't load this item${AppErrorMessages.network}`);
    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['invalid-id', "This link doesn't point to a valid discovery."],
    ['missing', "This item doesn't exist or is no longer available."],
  ] as const)('shows "not found" (%s) with a Go back action', async (reason, message) => {
    await renderWithStore(<DiscoveryItemView state={{ status: 'not-found', reason }} onBack={onBack} />);

    expect(screen.getByText('Content not found')).toBeOnTheScreen();
    expect(screen.getByText(message)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('offers Try again for an unusable response', async () => {
    const retry = jest.fn();
    await renderWithStore(<DiscoveryItemView state={{ status: 'not-found', reason: 'unusable', retry }} onBack={onBack} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
