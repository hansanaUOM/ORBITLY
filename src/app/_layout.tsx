import { DarkTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { Provider } from 'react-redux';

import { Screen } from '@/components/ui/screen';
import { LoadingState } from '@/components/ui/state-views';
import { Colors, DefaultColorScheme } from '@/constants/theme';
import { selectAuthStatus } from '@/features/auth/auth-slice';
import { SessionRestoreError } from '@/features/auth/components/session-restore-error';
import { restoreSession } from '@/features/auth/session-restore';
import { validateSession } from '@/features/auth/session-validation';
import { useConnectivityMonitoring } from '@/features/offline/connectivity-listener';
import { useHideSplashScreen } from '@/hooks/use-hide-splash-screen';
import { store, type AppDispatch } from '@/store';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

// Keep the native splash visible until the saved session has been checked (T15). Called at module
// scope without awaiting, as the Expo SDK 58 docs recommend, so it runs before the first render.
SplashScreen.preventAutoHideAsync().catch(() => {
  // Splash already hidden or unavailable — restoration still works, the app just shows sooner.
});

const palette = Colors[DefaultColorScheme];

// Navigation chrome (screen backgrounds, headers, tab bar) uses Orbitly's palette instead of the
// stock React Navigation colours, independent of the device's light/dark setting (decision D8).
const navigationTheme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: palette.primary,
    background: palette.background,
    card: palette.surface,
    text: palette.text,
    border: palette.border,
    notification: palette.danger,
  },
};

/**
 * Restores the session offline (T15); only once a saved session has been restored, checks it online
 * in the background (T17). The splash and routes depend on the restore alone, never on the network
 * check. Not run after a normal login (its tokens are brand new).
 */
async function restoreThenValidate(dispatch: AppDispatch) {
  const restored = await dispatch(restoreSession());
  if (restoreSession.fulfilled.match(restored) && restored.payload) {
    void dispatch(validateSession());
  }
}

/**
 * Session restoration + auth gate.
 *
 * - `restoring`: renders no routes (neither guard may decide yet), behind the splash screen; during a
 *   retry, after the splash is gone, a loading indicator instead.
 * - `restoreFailed`: secure storage couldn't be read — a retry screen, not Login.
 * - `signedIn` / `signedOut`: exactly one route group is available; Expo Router switches groups
 *   automatically when the status changes, so signing in/out needs no manual navigation.
 */
function RootNavigator() {
  const dispatch = useAppDispatch();
  const status = useAppSelector(selectAuthStatus);
  const restoreStarted = useRef(false);

  // One NetInfo subscription for the app's lifetime (T30), independent of auth state and of the
  // splash/restore flow; removed when the root unmounts.
  useConnectivityMonitoring();

  useEffect(() => {
    // Once per mount (guards against effects running twice); the thunk itself also refuses to run
    // unless the status is `restoring`/`restoreFailed`.
    if (restoreStarted.current) {
      return;
    }
    restoreStarted.current = true;
    void restoreThenValidate(dispatch);
  }, [dispatch]);

  const splashHidden = useHideSplashScreen(status !== 'restoring');

  if (status === 'restoring') {
    return splashHidden ? (
      <Screen>
        <LoadingState message="Opening your session…" testID="session-restoring" />
      </Screen>
    ) : null;
  }

  if (status === 'restoreFailed') {
    return <SessionRestoreError onRetry={() => void restoreThenValidate(dispatch)} />;
  }

  const isSignedIn = status === 'signedIn';
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={isSignedIn}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={!isSignedIn}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <Provider store={store}>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style="light" />
        <RootNavigator />
      </ThemeProvider>
    </Provider>
  );
}
