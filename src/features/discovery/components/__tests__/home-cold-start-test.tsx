import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';

import { apodVideoCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { ApodHighlight } from '@/features/discovery/components/apod-highlight';
import { NewsFeed } from '@/features/discovery/components/news-feed';
import { normalizeApod, normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { getLastUpdatedText } from '@/features/offline/components/last-updated-notice';
import { feedCacheStorageKey, saveFeedCache } from '@/features/offline/feed-cache';
import { baseApi } from '@/services/api/base-api';
import { setupStore, type AppStore } from '@/store';

/*
 * T33 offline cold start, end to end on a fresh store: the saved lists exist only in AsyncStorage
 * (Orbitly's feed cache), every request fails like airplane mode, and the store's own launch
 * hydration must bring them onto Home's two sections. Nothing is injected into Redux.
 */
const asItem = (item: DiscoveryItem | null): DiscoveryItem => {
  if (!item) throw new Error('fixture did not normalise');
  return item;
};
const SAVED_NEWS = asItem(normalizeNewsArticle(newsArticlesPage.results[1]));
const SAVED_APOD = asItem(normalizeApod(apodVideoCurrent));
const SAVED_AT = Date.parse('2026-12-13T08:15:00.000Z');
const storage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

let store: AppStore;
let fetchSpy: jest.SpiedFunction<typeof fetch>;

async function renderHome() {
  store = setupStore(); // launch: hydration starts here
  await render(
    <Provider store={store}>
      <NewsFeed onPressItem={jest.fn()} ListHeaderComponent={<ApodHighlight onPressItem={jest.fn()} />} />
    </Provider>
  );
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  fetchSpy = jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));
});

afterEach(async () => {
  await act(async () => {
    store.dispatch(baseApi.util.resetApiState());
  });
  await new Promise((resolve) => setTimeout(resolve, 0));
  fetchSpy.mockRestore();
});

describe('Home offline cold start', () => {
  it('shows both saved lists from AsyncStorage with "Last updated", not the error states', async () => {
    await saveFeedCache('news', [SAVED_NEWS], SAVED_AT);
    await saveFeedCache('apod', [SAVED_APOD], SAVED_AT);
    await renderHome();

    expect(await screen.findByText(SAVED_NEWS.title)).toBeOnTheScreen();
    expect(await screen.findByTestId('apod-highlight-card')).toBeOnTheScreen();
    const savedAt = new Date(SAVED_AT).toISOString();
    expect(screen.getByLabelText(getLastUpdatedText('news', savedAt))).toBeOnTheScreen();
    expect(screen.getByLabelText(getLastUpdatedText('picture', savedAt))).toBeOnTheScreen();

    // Both requests really failed (offline); the content can only have come from the feed cache.
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
    expect(screen.queryByTestId('news-feed-error')).toBeNull();
    expect(screen.queryByTestId('apod-highlight-error')).toBeNull();
    expect(storage.setItem).toHaveBeenCalledTimes(2); // only the two seeding saves; hydration never writes
  });

  it('without saved lists, shows the existing error states once hydration has finished', async () => {
    await renderHome();
    expect(await screen.findByTestId('news-feed-error')).toBeOnTheScreen();
    expect(await screen.findByTestId('apod-highlight-error')).toBeOnTheScreen();
    expect(screen.queryByTestId('news-feed-last-updated')).toBeNull();
  });

  it('a corrupt saved list is ignored: error state, no crash', async () => {
    await AsyncStorage.setItem(feedCacheStorageKey('news'), '{"version":1,');
    await saveFeedCache('apod', [SAVED_APOD], SAVED_AT);
    await renderHome();

    expect(await screen.findByTestId('news-feed-error')).toBeOnTheScreen();
    expect(await screen.findByTestId('apod-highlight-card')).toBeOnTheScreen();
  });

  it('while the saved list is still being read, shows loading (not a blank screen or an error)', async () => {
    const held: ((value: string | null) => void)[] = [];
    const original = storage.getItem.getMockImplementation();
    storage.getItem.mockImplementation(
      () =>
        new Promise((resolve) => {
          held.push(resolve);
        })
    );
    await renderHome();
    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2)); // both requests already failed

    expect(screen.getByTestId('news-feed-loading')).toBeOnTheScreen();
    expect(screen.getByTestId('apod-highlight-loading')).toBeOnTheScreen();
    expect(screen.queryByTestId('news-feed-error')).toBeNull();

    if (original) storage.getItem.mockImplementation(original);
    await act(async () => {
      held.forEach((resolve) => resolve(null)); // nothing saved: the errors appear now
    });
    expect(await screen.findByTestId('news-feed-error')).toBeOnTheScreen();
    expect(await screen.findByTestId('apod-highlight-error')).toBeOnTheScreen();
  });
});
