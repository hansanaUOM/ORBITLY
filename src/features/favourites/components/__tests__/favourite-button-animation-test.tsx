import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';

import { Motion } from '@/constants/theme';
import type { AuthUser } from '@/features/auth/types';
import { newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { FavouriteButton } from '@/features/favourites/components/favourite-button';
import { selectFavouritesHydrated, selectIsFavourite } from '@/features/favourites/favourites-slice';
import { setupStore, type AppStore } from '@/store';
import { animatedScale } from '@/test-utils/animated-style';

/*
 * T42: the favourite heart's feedback animation. Reanimated runs its JS implementation in Jest
 * (test/jest-resolver.js + setUpTests in test/jest-setup-after-env.ts) and advances animations with
 * Jest's fake timers, so these tests read the real animated scale at chosen points in time. They
 * prove the timing logic and the final state, not how it looks on a phone.
 *
 * `useReducedMotion` reads the system setting at app start; it is replaced here so both settings
 * can be tested. Everything else in Reanimated is the real module.
 */
let mockReduceMotion = false;
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  ...jest.requireActual('react-native-reanimated'),
  useReducedMotion: () => mockReduceMotion,
}));

const item: DiscoveryItem = (() => {
  const normalised = normalizeNewsArticle(newsArticlesPage.results[0]);
  if (!normalised) throw new Error('fixture did not normalise');
  return normalised;
})();
const EMILY: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: '',
};

let store: AppStore;
let fakeTimers = false;

beforeEach(async () => {
  await AsyncStorage.clear();
  mockReduceMotion = false;
  store = setupStore({ auth: { status: 'signedIn', user: EMILY } });
});

afterEach(async () => {
  if (fakeTimers) {
    await act(async () => {
      await jest.runOnlyPendingTimersAsync();
    });
    jest.useRealTimers();
    fakeTimers = false;
  }
});

const button = () => screen.getByTestId('favourite-button');
/** The element that carries the scale (wraps the button). */
const scaleOf = () => animatedScale(screen.getByTestId('favourite-button-animated'));
const isSaved = () => selectIsFavourite(item.id)(store.getState());

/** Renders the button, waits for the user's favourites to load, then switches to fake timers. */
async function renderReady() {
  await render(
    <Provider store={store}>
      <FavouriteButton item={item} />
    </Provider>
  );
  await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));
  jest.useFakeTimers();
  fakeTimers = true;
}

const advance = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
/** Long enough for any heart animation to finish. */
const settle = () => advance(Motion.favouriteOutMs + Motion.favouriteBackMs + 200);

describe('FavouriteButton feedback animation (T42)', () => {
  it('starts at normal size', async () => {
    await renderReady();

    expect(scaleOf()).toBe(1);
  });

  it('adding: the state, label and selected look change at once; the heart pops, then settles at 1', async () => {
    await renderReady();

    await fireEvent.press(button());

    // Nothing waits for the animation.
    expect(isSaved()).toBe(true);
    expect(button()).toBeSelected();
    expect(button()).toHaveAccessibleName(`Remove "${item.title}" from favourites`);

    await advance(Motion.favouriteOutMs / 2);
    expect(scaleOf()).toBeGreaterThan(1);
    expect(scaleOf()).toBeLessThanOrEqual(Motion.favouriteAddScale);

    await settle();
    expect(scaleOf()).toBe(1);
    expect(button()).toBeSelected();
  });

  it('removing: the state changes at once; the heart dips, then settles at 1', async () => {
    await renderReady();
    await fireEvent.press(button());
    await settle();

    await fireEvent.press(button());

    expect(isSaved()).toBe(false);
    expect(button()).not.toBeSelected();
    expect(button()).toHaveAccessibleName(`Add "${item.title}" to favourites`);

    await advance(Motion.favouriteOutMs / 2);
    expect(scaleOf()).toBeLessThan(1);
    expect(scaleOf()).toBeGreaterThanOrEqual(Motion.favouriteRemoveScale);

    await settle();
    expect(scaleOf()).toBe(1);
    expect(button()).not.toBeSelected();
  });

  it('rapid taps: every tap toggles, and the heart ends at normal size in the final state', async () => {
    await renderReady();

    for (let tap = 1; tap <= 5; tap++) {
      await fireEvent.press(button());
      expect(isSaved()).toBe(tap % 2 === 1);
      await advance(30); // well inside the running animation
    }

    await settle();
    expect(scaleOf()).toBe(1);
    expect(isSaved()).toBe(true);
    expect(button()).toBeSelected();
    expect(button()).toHaveAccessibleName(`Remove "${item.title}" from favourites`);
  });

  it('with reduce motion on, toggles normally and never changes size', async () => {
    mockReduceMotion = true;
    await renderReady();

    await fireEvent.press(button());
    expect(isSaved()).toBe(true);
    expect(button()).toBeSelected();
    for (const ms of [10, Motion.favouriteOutMs / 2, Motion.favouriteOutMs, 500]) {
      await advance(ms);
      expect(scaleOf()).toBe(1);
    }

    await fireEvent.press(button());
    expect(isSaved()).toBe(false);
    expect(button()).not.toBeSelected();
    await advance(Motion.favouriteOutMs / 2);
    expect(scaleOf()).toBe(1);
  });
});
