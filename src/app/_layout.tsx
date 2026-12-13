import { DarkTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Provider } from 'react-redux';

import { Colors, DefaultColorScheme } from '@/constants/theme';
import { selectIsSignedIn } from '@/features/auth/auth-slice';
import { store } from '@/store';
import { useAppSelector } from '@/store/hooks';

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
 * Auth gate: exactly one group is available at a time. When the auth status changes, Expo Router
 * removes the now-protected screens and shows the first available group, so signing in/out needs
 * no manual navigation.
 */
function RootNavigator() {
  const isSignedIn = useAppSelector(selectIsSignedIn);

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
