import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';

import { apodImageCurrent, apodVideoCurrent } from '@/features/discovery/__fixtures__/api-responses';
import { APOD_HIGHLIGHT_DAYS, ApodHighlight, getApodHighlightLabel } from '@/features/discovery/components/apod-highlight';
import { normalizeApod } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { AppErrorMessages } from '@/services/api/app-error';
import { baseApi } from '@/services/api/base-api';
import { NASA_APOD_BASE_URL } from '@/services/config';
import { setupStore, type AppStore } from '@/store';
import { apodDateFromUrl, apodListResponseFor, jsonResponse } from '@/test-utils/home-fetch';
import { formatDate } from '@/utils/format-date';

// Real store + real APOD endpoint; only `fetch` is mocked with real APOD Basic entries, dated as the
// newest day of the request's window so they always pass the endpoint's date check.
const TITLE = 'Geminid Meteors over MAGIC Telescopes';
const IMAGE_URL =
  'https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/GeminidsMagic2_Rosadzinski_6000.jpg';
const STILL_FRAME =
  'https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/SolarWindSounds_Parker_first_frame.jpg';

let store: AppStore;
let fetchSpy: jest.SpiedFunction<typeof fetch>;
/** Rejects requests the test left unanswered, so RTK clears its 15 s timeout timer (no open handle). */
let settleUnanswered: (() => void)[] = [];
const unanswered = () =>
  new Promise<Response>((_resolve, reject) => {
    settleUnanswered.push(() => reject(new TypeError('Network request failed')));
  });
let onPressItem: jest.Mock;

beforeEach(async () => {
  // T33: a list saved by one test (T32) would otherwise be shown instead of the next test's state.
  await AsyncStorage.clear();
  store = setupStore();
  fetchSpy = jest.spyOn(globalThis, 'fetch');
  onPressItem = jest.fn();
});

afterEach(async () => {
  await act(async () => {
    settleUnanswered.forEach((settle) => settle());
    settleUnanswered = [];
    store.dispatch(baseApi.util.resetApiState());
    await new Promise((resolve) => setTimeout(resolve, 0)); // RTK's batched notification
  });
  fetchSpy.mockRestore();
});

/** Answers the APOD list request with `entry` (dated as the newest requested day). */
const answerWith = (entry: Record<string, unknown>) =>
  fetchSpy.mockImplementation(async (input) => apodListResponseFor((input as Request).url, entry));

const requestedUrl = () => (fetchSpy.mock.calls[0][0] as Request).url;
const requestedDate = () => apodDateFromUrl(requestedUrl());

const renderHighlight = () =>
  render(
    <Provider store={store}>
      <ApodHighlight onPressItem={onPressItem} />
    </Provider>
  );

const featuredCard = () => screen.findByRole('button', { name: /^Astronomy Picture of the Day/ });

describe('ApodHighlight', () => {
  it('shows the section heading and a compact loading card while the first request is pending', async () => {
    fetchSpy.mockImplementation(unanswered);

    await renderHighlight();

    expect(screen.getByRole('header', { name: 'Astronomy Picture of the Day' })).toBeOnTheScreen();
    expect(screen.getByRole('progressbar', { name: 'Loading the picture of the day…' })).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('requests the most recent APODs from the APOD Basic API', async () => {
    answerWith(apodImageCurrent);

    await renderHighlight();
    await featuredCard();

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(requestedUrl()).toMatch(
      new RegExp(`^${NASA_APOD_BASE_URL}\\?date_from=\\d{6}&date_to=\\d{6}&per_page=${APOD_HIGHLIGHT_DAYS}$`)
    );
    expect(requestedUrl()).not.toMatch(/api\.nasa\.gov|api_key/);
  });

  it('features the latest APOD with its image, title, date, summary and credit', async () => {
    answerWith(apodImageCurrent);

    await renderHighlight();

    const card = await featuredCard();
    const date = formatDate(requestedDate());
    expect(card).toHaveAccessibleName(`Astronomy Picture of the Day: ${TITLE}. ${date}`);
    expect(screen.getByText(TITLE)).toBeOnTheScreen();
    expect(screen.getByText(date ?? '')).toBeOnTheScreen();
    expect(screen.getByText(/^What's crashing into Earth's atmosphere\?/)).toHaveProp('numberOfLines', 4);
    expect(screen.getByText('Credit: Marcin Rosadziński')).toBeOnTheScreen();
    expect(screen.getByTestId('apod-highlight-image')).toHaveProp('source', [expect.objectContaining({ uri: IMAGE_URL })]);
    expect(screen.getByTestId('apod-highlight-image')).toHaveProp('cachePolicy', 'memory-disk'); // T34
    expect(screen.queryByTestId('apod-highlight-video')).toBeNull();
  });

  it('features only the newest entry when several are returned', async () => {
    fetchSpy.mockImplementation(async (input) => {
      const newest = apodDateFromUrl((input as Request).url);
      const older = new Date(Date.parse(newest) - 86_400_000).toISOString().slice(0, 10);
      return jsonResponse([
        { ...apodVideoCurrent, date: older },
        { ...apodImageCurrent, date: newest },
      ]);
    });

    await renderHighlight();

    expect(await featuredCard()).toHaveAccessibleName(new RegExp(`: ${TITLE}\\.`));
    expect(screen.getAllByRole('button')).toHaveLength(1);
  });

  it('marks a video and shows its still frame (never the video page) as the image', async () => {
    answerWith(apodVideoCurrent);

    await renderHighlight();

    const card = await featuredCard();
    expect(card).toHaveAccessibleName(/^Astronomy Picture of the Day, video: Parker: Sounds of the Solar Wind/);
    expect(screen.getByText(`${formatDate(requestedDate())} · Video`)).toBeOnTheScreen();
    expect(screen.getByTestId('apod-highlight-video')).toBeOnTheScreen();
    expect(screen.getByTestId('apod-highlight-image')).toHaveProp('source', [expect.objectContaining({ uri: STILL_FRAME })]);
  });

  it('shows the placeholder when the APOD has no image', async () => {
    answerWith({ ...apodImageCurrent, hdurl: '' });

    await renderHighlight();
    await featuredCard();

    expect(screen.getByTestId('apod-highlight-image-fallback')).toBeOnTheScreen();
    expect(screen.queryByTestId('apod-highlight-image')).toBeNull();
  });

  it('switches to the placeholder when the image fails to load', async () => {
    answerWith(apodImageCurrent);
    await renderHighlight();
    await featuredCard();

    await fireEvent(screen.getByTestId('apod-highlight-image'), 'error', { nativeEvent: { error: 'offline' } });

    expect(screen.getByTestId('apod-highlight-image-fallback')).toBeOnTheScreen();
  });

  it('calls onPressItem with the APOD, whose ID is the canonical apod-YYYY-MM-DD', async () => {
    answerWith(apodImageCurrent);
    await renderHighlight();

    await fireEvent.press(await featuredCard());

    expect(onPressItem).toHaveBeenCalledTimes(1);
    expect(onPressItem).toHaveBeenCalledWith(
      expect.objectContaining({ id: `apod-${requestedDate()}`, source: 'apod', sourceId: requestedDate() })
    );
  });

  describe('errors', () => {
    it('shows a compact error with a friendly message (no raw body) when the request fails', async () => {
      fetchSpy.mockResolvedValue(jsonResponse({ code: 'internal', message: 'Upstream exploded' }, 503));

      await renderHighlight();

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(`Couldn't load the picture of the day${AppErrorMessages.server}`);
      expect(screen.queryByText(/Upstream exploded/)).toBeNull();
      expect(screen.getByRole('button', { name: 'Retry' })).toBeOnTheScreen();
      expect(screen.getByRole('header', { name: 'Astronomy Picture of the Day' })).toBeOnTheScreen();
    });

    it('shows the network message when offline', async () => {
      fetchSpy.mockRejectedValue(new TypeError('Network request failed'));

      await renderHighlight();

      expect(await screen.findByRole('alert')).toHaveTextContent(AppErrorMessages.network, { exact: false });
    });

    it('treats an unusable response as an error', async () => {
      fetchSpy.mockResolvedValue(jsonResponse({ not: 'a list' }));

      await renderHighlight();

      expect(await screen.findByRole('alert')).toHaveTextContent(AppErrorMessages['invalid-response'], {
        exact: false,
      });
    });

    it('Retry refetches APOD: a spinner while in flight, then the featured APOD', async () => {
      let release: () => void = () => undefined;
      fetchSpy
        .mockResolvedValueOnce(jsonResponse({ code: 'unavailable' }, 503))
        .mockImplementationOnce(
          (input) =>
            new Promise((resolve) => {
              release = () => resolve(apodListResponseFor((input as Request).url, apodImageCurrent));
            })
        );
      await renderHighlight();
      await screen.findByRole('alert');

      await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

      await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
      expect(screen.getByRole('progressbar', { name: 'Loading the picture of the day…' })).toBeOnTheScreen();
      expect(screen.queryByRole('alert')).toBeNull();

      await act(async () => release());

      expect(await featuredCard()).toBeOnTheScreen();
    });
  });

  it('shows a calm empty notice (not an error) for a valid empty response, with Check again', async () => {
    fetchSpy.mockResolvedValueOnce(jsonResponse([])).mockImplementationOnce(async (input) =>
      apodListResponseFor((input as Request).url, apodImageCurrent)
    );

    await renderHighlight();

    expect(await screen.findByText('No picture of the day yet')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Check again' }));

    expect(await featuredCard()).toBeOnTheScreen();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});

describe('getApodHighlightLabel', () => {
  const item = normalizeApod(apodImageCurrent) as DiscoveryItem;

  it('omits a missing date', () => {
    expect(getApodHighlightLabel({ ...item, publishedAt: null })).toBe(`Astronomy Picture of the Day: ${TITLE}`);
  });
});
