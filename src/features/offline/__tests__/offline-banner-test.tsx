import glyphMap from '@react-native-vector-icons/feather/glyphmaps/Feather.json';
import { act, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, Platform, StyleSheet } from 'react-native';
import { Provider } from 'react-redux';

import { Colors, DefaultColorScheme, Typography } from '@/constants/theme';
import { OFFLINE_BANNER_MESSAGE, OfflineBanner } from '@/features/offline/components/offline-banner';
import { connectivityChanged } from '@/features/offline/connectivity-slice';
import { setupStore, type AppStore } from '@/store';

const palette = Colors[DefaultColorScheme];
let announce: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibility>;

beforeEach(() => {
  announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
});

afterEach(() => {
  announce.mockRestore();
});

async function renderBanner(isOnline: boolean | null): Promise<AppStore> {
  const store = setupStore({ connectivity: { isOnline } });
  await render(
    <Provider store={store}>
      <OfflineBanner />
    </Provider>
  );
  return store;
}

describe('OfflineBanner', () => {
  it('shows the exact message when the device is offline', async () => {
    await renderBanner(false);
    expect(screen.getByText("You're offline — showing saved content")).toBeOnTheScreen();
    expect(OFFLINE_BANNER_MESSAGE).toBe("You're offline — showing saved content");
  });

  it('renders nothing while online', async () => {
    await renderBanner(true);
    expect(screen.queryByTestId('offline-banner')).toBeNull();
    expect(screen.queryByText(OFFLINE_BANNER_MESSAGE)).toBeNull();
    expect(screen.toJSON()).toBeNull(); // takes no space
  });

  it('renders nothing while connectivity is unknown', async () => {
    await renderBanner(null);
    expect(screen.queryByTestId('offline-banner')).toBeNull();
    expect(screen.toJSON()).toBeNull();
  });

  it('uses the warning token for the text, icon and border, and the wifi-off icon', async () => {
    await renderBanner(false);

    expect(screen.getByText(OFFLINE_BANNER_MESSAGE)).toHaveStyle({ ...Typography.label, color: palette.warning });
    const icon = screen.getByTestId('offline-banner-icon', { includeHiddenElements: true });
    // A Feather icon renders as text whose content is the glyph (see icon-test.tsx).
    expect(icon).toHaveTextContent(String.fromCodePoint(glyphMap['wifi-off']));
    expect(icon).toHaveStyle({ fontFamily: 'Feather', color: palette.warning });

    const container = screen.getByTestId('offline-banner').parent;
    expect(StyleSheet.flatten(container?.props.style)).toMatchObject({
      backgroundColor: palette.surfaceElevated,
      borderBottomColor: palette.warning,
    });
  });

  it('is one polite live alert announced by its message; the icon is not announced separately', async () => {
    await renderBanner(false);

    const banner = screen.getByRole('alert', { name: OFFLINE_BANNER_MESSAGE });
    expect(banner).toHaveProp('accessibilityLiveRegion', 'polite');
    expect(banner).toHaveProp('accessible', true);
    expect(within(banner).queryByTestId('offline-banner-icon')).toBeNull(); // hidden from screen readers
    expect(screen.getAllByRole('alert')).toHaveLength(1);
  });

  it('announces the message once each time it appears (iOS has no live regions)', async () => {
    const store = await renderBanner(true);
    expect(announce).not.toHaveBeenCalled();

    await act(async () => {
      store.dispatch(connectivityChanged(false));
    });
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith(OFFLINE_BANNER_MESSAGE);

    await act(async () => {
      store.dispatch(connectivityChanged(false)); // no change → no second announcement
    });
    expect(announce).toHaveBeenCalledTimes(1);
  });

  it('on iOS announces again when it reappears after a reconnection', async () => {
    const store = await renderBanner(false);
    expect(announce).toHaveBeenCalledTimes(1);

    await act(async () => {
      store.dispatch(connectivityChanged(true));
    });
    expect(announce).toHaveBeenCalledTimes(1); // coming online is not announced

    await act(async () => {
      store.dispatch(connectivityChanged(false));
    });
    expect(announce).toHaveBeenCalledTimes(2);
    expect(announce).toHaveBeenLastCalledWith(OFFLINE_BANNER_MESSAGE);
  });

  it('on Android relies on the live region only (no extra announcement that would be read twice)', async () => {
    const platform = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      await renderBanner(false);

      const alert = screen.getByRole('alert', { name: OFFLINE_BANNER_MESSAGE });
      expect(alert).toHaveProp('accessibilityLiveRegion', 'polite');
      expect(announce).not.toHaveBeenCalled();
    } finally {
      platform.restore();
    }
  });

  it('appears and disappears with the Redux connectivity state', async () => {
    const store = await renderBanner(null);

    await act(async () => {
      store.dispatch(connectivityChanged(false));
    });
    expect(screen.getByRole('alert', { name: OFFLINE_BANNER_MESSAGE })).toBeOnTheScreen();

    await act(async () => {
      store.dispatch(connectivityChanged(true));
    });
    expect(screen.queryByTestId('offline-banner')).toBeNull();

    await act(async () => {
      store.dispatch(connectivityChanged(false));
    });
    expect(screen.getByTestId('offline-banner')).toBeOnTheScreen();

    await act(async () => {
      store.dispatch(connectivityChanged(null));
    });
    expect(screen.queryByTestId('offline-banner')).toBeNull();
  });
});
