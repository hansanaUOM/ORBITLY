import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { renderRouter, screen } from 'expo-router/testing-library';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { selectFavouritesHydrated } from '@/features/favourites/favourites-slice';
import { baseApi } from '@/services/api/base-api';
import { store } from '@/store';
import { answerHomeRequests, apodDateFromUrl, isApodListUrl } from '@/test-utils/home-fetch';

// T28 end to end: real routes, store, endpoints and T27 persistence; only `fetch`, SecureStore and
// AsyncStorage (official mock) are stand-ins.
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  WebBrowserResultType: { OPENED: 'opened', CANCEL: 'cancel', DISMISS: 'dismiss', LOCKED: 'locked' },
}));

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
const NEWS_TITLE = 'What’s Happening in Space Policy December 13-19, 2026';
const NEWS_ID = 'news-41423';

let fetchSpy: jest.SpiedFunction<typeof fetch>;

beforeEach(async () => {
  await AsyncStorage.clear();
  fetchSpy = jest.spyOn(globalThis, 'fetch').mockImplementation(async (input) => answerHomeRequests(input));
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

const cardFor = (title: string) => screen.findByRole('button', { name: new RegExp(`^News: ${title}`) });
/**
 * The Home card's heart. Home stays mounted under Details (stack anchor), so it can be checked while
 * Details is open (hidden from the accessibility tree there) — no back navigation needed.
 */
function homeHeart(title: string) {
  const heart = screen
    .getAllByTestId('discovery-card-favourite', { includeHiddenElements: true })
    .find((element) => String(element.props.accessibilityLabel).includes(`"${title}"`));
  if (!heart) throw new Error(`No Home card heart for "${title}"`);
  return heart;
}
const detailsHeart = () => screen.getByTestId('discovery-details-favourite');

/**
 * Lets queued work (the persistence listener's storage writes, RTK's batched notifications) finish
 * inside one act(). Under renderRouter's fake timers, an async `waitFor` callback that awaits storage
 * overlapped RNTL's own act() scopes and broke the following tests, so storage is read after this.
 */
async function settle() {
  await act(async () => {
    await jest.runOnlyPendingTimersAsync();
  });
}

async function openHomeAs(account: AuthUser) {
  store.dispatch(signedIn(account));
  const rendered = await renderRouter('./src/app');
  await cardFor(NEWS_TITLE);
  await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));
  return rendered;
}

const storedIds = async (userId: number) =>
  (JSON.parse((await AsyncStorage.getItem(`orbitly.favourites.v1.${userId}`)) ?? '[]') as { item: { id: string } }[]).map(
    (entry) => entry.item.id
  );

describe('favourite toggle across Home and Details', () => {
  it('favouriting in Details immediately selects the heart on the Home card underneath', async () => {
    await openHomeAs(EMILY);
    await fireEvent.press(await cardFor(NEWS_TITLE));
    expect(screen).toHavePathname(`/discovery/${NEWS_ID}`);
    expect(homeHeart(NEWS_TITLE)).not.toBeSelected();

    await fireEvent.press(detailsHeart());

    expect(detailsHeart()).toBeSelected();
    expect(homeHeart(NEWS_TITLE)).toBeSelected();
    expect(
      screen.getByRole('button', { name: new RegExp(`^News: ${NEWS_TITLE}`), includeHiddenElements: true })
    ).toHaveAccessibleName(/In favourites$/);
    await settle();
    expect(await storedIds(1)).toEqual([NEWS_ID]);
  });

  it('the heart on a Home card toggles without opening Details, and Details then agrees', async () => {
    await openHomeAs(EMILY);

    await fireEvent.press(homeHeart(NEWS_TITLE));

    expect(screen).toHavePathname('/'); // no navigation
    expect(homeHeart(NEWS_TITLE)).toBeSelected();
    await fireEvent.press(await cardFor(NEWS_TITLE));
    expect(detailsHeart()).toBeSelected();

    await fireEvent.press(detailsHeart()); // and remove it again from Details
    expect(detailsHeart()).not.toBeSelected();
    expect(homeHeart(NEWS_TITLE)).not.toBeSelected();
    await settle();
    expect(await storedIds(1)).toEqual([]);
  });

  it('an APOD can be favourited from its Details screen', async () => {
    await openHomeAs(EMILY);
    const date = apodDateFromUrl(fetchSpy.mock.calls.map(([input]) => (input as Request).url).find(isApodListUrl) ?? '');
    await fireEvent.press(await screen.findByRole('button', { name: /^Astronomy Picture of the Day/ }));

    await fireEvent.press(detailsHeart());

    expect(detailsHeart()).toBeSelected();
    await settle();
    expect(await storedIds(1)).toEqual([`apod-${date}`]);
  });
});

describe('per-user favourites through the UI', () => {
  it('keeps favourites across logout and login, and never shows them to another user', async () => {
    await openHomeAs(EMILY);
    await fireEvent.press(homeHeart(NEWS_TITLE));
    await settle();
    expect(await storedIds(1)).toEqual([NEWS_ID]);

    // Another user on the same device: nothing selected, and their change goes to their own key.
    await act(async () => {
      store.dispatch(signedOut());
      store.dispatch(signedIn(MICHAEL));
    });
    await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));
    expect(homeHeart(NEWS_TITLE)).not.toBeSelected();

    // Emily again: her favourite is back.
    await act(async () => {
      store.dispatch(signedOut());
      store.dispatch(signedIn(EMILY));
    });
    await waitFor(() => expect(homeHeart(NEWS_TITLE)).toBeSelected());
    expect(await storedIds(1)).toEqual([NEWS_ID]);
    expect(await storedIds(2)).toEqual([]);
  });
});
