import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Provider } from 'react-redux';

import { Motion, TouchTarget } from '@/constants/theme';
import { newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { DiscoveryCard, getDiscoveryCardLabel } from '@/features/discovery/components/discovery-card';
import { normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import { selectFavouritesHydrated, selectIsFavourite } from '@/features/favourites/favourites-slice';
import { setupStore, type AppStore } from '@/store';
import { animatedScale } from '@/test-utils/animated-style';

/*
 * T42: the card's press-scale feedback. Reanimated runs its JS implementation in Jest and is
 * advanced with fake timers (see favourite-button-animation-test.tsx), so the real animated scale
 * is read. `useReducedMotion` is replaced to test both settings.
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

let store: AppStore;
let onPress: jest.Mock;
let fakeTimers = false;

beforeEach(async () => {
  await AsyncStorage.clear();
  mockReduceMotion = false;
  onPress = jest.fn();
  store = setupStore({
    auth: {
      status: 'signedIn',
      user: { id: 1, username: 'emilys', firstName: 'Emily', lastName: 'Johnson', email: 'e@x.com', image: '' },
    },
  });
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

const cardButton = () => screen.getByTestId('discovery-card');
const heartButton = () => screen.getByTestId('discovery-card-favourite');
/** The card's outer wrapper carries the scale (card and heart move together). */
const cardScale = () => animatedScale(screen.getByTestId('discovery-card-container'));

async function renderReady() {
  await render(
    <Provider store={store}>
      <DiscoveryCard item={item} onPress={onPress} />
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

describe('DiscoveryCard press feedback (T42)', () => {
  it('shrinks slightly while pressed and returns to normal size on release', async () => {
    await renderReady();
    expect(cardScale()).toBe(1);

    await fireEvent(cardButton(), 'pressIn');
    await advance(Motion.pressInMs + 100);
    expect(cardScale()).toBeCloseTo(Motion.pressScale, 5);

    await fireEvent(cardButton(), 'pressOut');
    await advance(Motion.pressOutMs + 100);
    expect(cardScale()).toBe(1);
  });

  it('a cancelled press (press-in, press-out, no press) also returns to normal size and does not open Details', async () => {
    await renderReady();

    await fireEvent(cardButton(), 'pressIn');
    await advance(Motion.pressInMs / 2);
    await fireEvent(cardButton(), 'pressOut');
    await advance(Motion.pressOutMs + 100);

    expect(cardScale()).toBe(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('a full press still opens Details exactly once, and the card ends at normal size', async () => {
    await renderReady();

    await fireEvent.press(cardButton());
    await advance(Motion.pressInMs + Motion.pressOutMs + 100);

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(cardScale()).toBe(1);
  });

  it('keeps the card label, hint, role and 48 dp minimum, and the heart as a separate control', async () => {
    await renderReady();
    await fireEvent(cardButton(), 'pressIn');
    await advance(Motion.pressInMs + 100);

    expect(cardButton()).toHaveAccessibleName(getDiscoveryCardLabel(item, false));
    expect(cardButton()).toHaveProp('accessibilityHint', 'Opens the details');
    expect(cardButton()).toHaveProp('accessibilityRole', 'button');
    expect(cardButton()).toHaveStyle({ minHeight: TouchTarget });
    expect(screen.getAllByRole('button')).toHaveLength(2);

    await fireEvent(cardButton(), 'pressOut');
  });

  it('pressing the heart toggles the favourite without opening Details or shrinking the card', async () => {
    await renderReady();

    await fireEvent.press(heartButton());
    await advance(Motion.pressInMs + 50);

    expect(selectIsFavourite(item.id)(store.getState())).toBe(true);
    expect(onPress).not.toHaveBeenCalled();
    expect(cardScale()).toBe(1);
  });

  it('with reduce motion on, the card never changes size and still opens Details', async () => {
    mockReduceMotion = true;
    await renderReady();

    await fireEvent(cardButton(), 'pressIn');
    await advance(Motion.pressInMs + 100);
    expect(cardScale()).toBe(1);

    await fireEvent(cardButton(), 'pressOut');
    await fireEvent.press(cardButton());
    await advance(Motion.pressOutMs + 100);
    expect(cardScale()).toBe(1);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
