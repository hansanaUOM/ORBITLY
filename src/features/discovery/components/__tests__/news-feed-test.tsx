import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Text } from 'react-native';
import { Provider } from 'react-redux';

import { newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { NEWS_FEED_LIMIT, NewsFeed } from '@/features/discovery/components/news-feed';
import { AppErrorMessages } from '@/services/api/app-error';
import { baseApi } from '@/services/api/base-api';
import { SPACEFLIGHT_NEWS_BASE_URL } from '@/services/config';
import { setupStore, type AppStore } from '@/store';

// Real store + real news endpoint; only `fetch` is mocked (real Spaceflight News fixtures).
const [first, second] = newsArticlesPage.results;
const FIRST_TITLE = 'What’s Happening in Space Policy December 13-19, 2026';
const SECOND_TITLE = 'Kazakhstan Joins Artemis Accords as NASA Reaches Record Signing Year';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const page = (results: unknown[]) => json({ ...newsArticlesPage, count: results.length, results });

/** A response the test resolves later, to observe in-flight states. */
function deferred() {
  let resolve: (response: Response) => void = () => undefined;
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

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
  // T33: stores read the saved feed at creation, and each successful load saves it (T32), so a list
  // saved by one test would otherwise replace the next test's error/empty state.
  await AsyncStorage.clear();
  store = setupStore();
  fetchSpy = jest.spyOn(globalThis, 'fetch');
  onPressItem = jest.fn();
});

afterEach(async () => {
  // The feed may still be mounted here, so the reset re-renders it: keep it inside act().
  await act(async () => {
    settleUnanswered.forEach((settle) => settle());
    settleUnanswered = [];
    store.dispatch(baseApi.util.resetApiState());
    await new Promise((resolve) => setTimeout(resolve, 0)); // RTK's batched notification
  });
  fetchSpy.mockRestore();
});

const renderFeed = () =>
  render(
    <Provider store={store}>
      <NewsFeed onPressItem={onPressItem} ListHeaderComponent={<Text>Space news</Text>} />
    </Provider>
  );

const loading = () => screen.queryByRole('progressbar', { name: 'Loading space news…' });
const cards = () => screen.queryAllByRole('button', { name: /^News: / });
type RefreshControlElement = { props: { refreshing: boolean; onRefresh: () => void } };
const refreshControl = () => screen.getByTestId('news-feed').props.refreshControl as RefreshControlElement;
/**
 * Simulates the pull gesture: calls the RefreshControl's `onRefresh`, exactly what the native control
 * calls (it is the list's `refreshControl` element, so RNTL's fireEvent can't reach it).
 */
const pullToRefresh = () => act(async () => refreshControl().props.onRefresh());

describe('NewsFeed', () => {
  it('shows the loading state (and the header) while the first request is pending', async () => {
    fetchSpy.mockImplementation(unanswered);

    await renderFeed();

    expect(loading()).toBeOnTheScreen();
    expect(screen.getByText('Space news')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText('No space news right now')).toBeNull();
  });

  it('requests one page of the newest articles', async () => {
    fetchSpy.mockResolvedValue(page([first, second]));

    await renderFeed();

    await screen.findByText(FIRST_TITLE);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect((fetchSpy.mock.calls[0][0] as Request).url).toBe(
      `${SPACEFLIGHT_NEWS_BASE_URL}/articles/?limit=${NEWS_FEED_LIMIT}`
    );
    expect(NEWS_FEED_LIMIT).toBe(20);
  });

  it('shows the articles as news cards, in order, with the header above them', async () => {
    fetchSpy.mockResolvedValue(page([first, second]));

    await renderFeed();

    await screen.findByText(FIRST_TITLE);
    expect(cards()).toHaveLength(2);
    expect(cards()[0]).toHaveAccessibleName(new RegExp(`^News: ${FIRST_TITLE}`));
    expect(cards()[1]).toHaveAccessibleName(new RegExp(`^News: ${SECOND_TITLE}`));
    expect(screen.getByText('Space news')).toBeOnTheScreen();
    expect(loading()).toBeNull();
    // T28: every card has its own heart button; nothing is favourited here.
    const hearts = screen.getAllByTestId('discovery-card-favourite');
    expect(hearts).toHaveLength(2);
    hearts.forEach((heart) => expect(heart).not.toBeSelected());
  });

  it('configures the list with stable item keys and a small first render', async () => {
    fetchSpy.mockResolvedValue(page([first, second]));

    await renderFeed();

    await screen.findByText(FIRST_TITLE);
    const list = screen.getByTestId('news-feed');
    expect(list).toHaveProp('initialNumToRender', 4);
    expect(list.props.keyExtractor({ id: 'news-41423' }, 0)).toBe('news-41423');
  });

  it('calls onPressItem with the pressed article', async () => {
    fetchSpy.mockResolvedValue(page([first, second]));
    await renderFeed();
    await screen.findByText(SECOND_TITLE);

    await fireEvent.press(cards()[1]);

    expect(onPressItem).toHaveBeenCalledTimes(1);
    expect(onPressItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'news-41422', sourceId: '41422' }));
  });

  describe('errors', () => {
    it('shows the error state with a friendly message (no raw body) when the first request fails', async () => {
      fetchSpy.mockResolvedValue(json({ detail: 'Upstream exploded: stack trace …' }, 503));

      await renderFeed();

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent(`Couldn't load space news${AppErrorMessages.server}`);
      expect(screen.queryByText(/Upstream exploded/)).toBeNull();
      expect(screen.getByRole('button', { name: 'Retry' })).toBeOnTheScreen();
      expect(screen.getByText('Space news')).toBeOnTheScreen(); // the header stays
      expect(screen.queryByText('No space news right now')).toBeNull();
    });

    it('shows the network message when offline', async () => {
      fetchSpy.mockRejectedValue(new TypeError('Network request failed'));

      await renderFeed();

      expect(await screen.findByRole('alert')).toHaveTextContent(AppErrorMessages.network, { exact: false });
    });

    it('treats an unusable response as an error, not as an empty feed', async () => {
      fetchSpy.mockResolvedValue(page([{ id: 1 }, { title: 'No ID' }]));

      await renderFeed();

      expect(await screen.findByRole('alert')).toHaveTextContent(AppErrorMessages['invalid-response'], {
        exact: false,
      });
      expect(screen.queryByText('No space news right now')).toBeNull();
    });

    it('retries the request when Retry is pressed and shows the cards once it succeeds', async () => {
      const retry = deferred();
      fetchSpy.mockResolvedValueOnce(json({ detail: 'down' }, 503)).mockReturnValueOnce(retry.promise);
      await renderFeed();
      await screen.findByRole('alert');

      await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

      // The retry is in flight: the spinner replaces the error.
      await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
      expect(loading()).toBeOnTheScreen();
      expect(screen.queryByRole('alert')).toBeNull();

      await act(async () => retry.resolve(page([first, second])));

      expect(await screen.findByText(FIRST_TITLE)).toBeOnTheScreen();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('stays stable and shows the error again when Retry also fails (still offline)', async () => {
      fetchSpy.mockRejectedValue(new TypeError('Network request failed'));
      await renderFeed();
      await screen.findByRole('alert');

      await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));

      await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
      expect(await screen.findByRole('alert')).toHaveTextContent(AppErrorMessages.network, { exact: false });
      expect(screen.getByRole('button', { name: 'Retry' })).toBeOnTheScreen();
    });
  });

  it('shows the empty state (not an error) when the API returns no articles', async () => {
    fetchSpy.mockResolvedValue(page([]));

    await renderFeed();

    expect(await screen.findByText('No space news right now')).toBeOnTheScreen();
    expect(screen.getByText('Pull down to check again.')).toBeOnTheScreen();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(cards()).toHaveLength(0);
    // Still the list, so pull-to-refresh works on the empty state too.
    expect(screen.getByTestId('news-feed')).toBeOnTheScreen();
  });

  describe('pull-to-refresh', () => {
    it('refetches, shows the refresh indicator and keeps the current cards while refreshing', async () => {
      const refresh = deferred();
      fetchSpy.mockResolvedValueOnce(page([second])).mockReturnValueOnce(refresh.promise);
      await renderFeed();
      await screen.findByText(SECOND_TITLE);
      expect(refreshControl().props.refreshing).toBe(false);

      await pullToRefresh();

      await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
      expect(refreshControl().props.refreshing).toBe(true);
      // The existing cards stay; no full-screen loading state.
      expect(screen.getByText(SECOND_TITLE)).toBeOnTheScreen();
      expect(loading()).toBeNull();

      await act(async () => refresh.resolve(page([first, second])));

      expect(await screen.findByText(FIRST_TITLE)).toBeOnTheScreen();
      expect(cards()).toHaveLength(2);
      await waitFor(() => expect(refreshControl().props.refreshing).toBe(false));
    });

    it('keeps the previous cards when a refresh fails', async () => {
      fetchSpy.mockResolvedValueOnce(page([first, second])).mockResolvedValueOnce(json({ detail: 'down' }, 503));
      await renderFeed();
      await screen.findByText(FIRST_TITLE);

      await pullToRefresh();

      await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(2));
      await waitFor(() => expect(refreshControl().props.refreshing).toBe(false));
      expect(cards()).toHaveLength(2);
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('can refresh an empty feed into a populated one', async () => {
      fetchSpy.mockResolvedValueOnce(page([])).mockResolvedValueOnce(page([first]));
      await renderFeed();
      await screen.findByText('No space news right now');

      await pullToRefresh();

      const card = await screen.findByRole('button', { name: new RegExp(`^News: ${FIRST_TITLE}`) });
      expect(within(card).getByText(FIRST_TITLE)).toBeOnTheScreen();
      expect(screen.queryByText('No space news right now')).toBeNull();
    });
  });
});
