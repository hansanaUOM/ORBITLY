import { DarkTheme, Stack, ThemeProvider, type Theme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Provider } from 'react-redux';

import { Colors, DefaultColorScheme } from '@/constants/theme';
import { store } from '@/store';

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

export default function RootLayout() {
  return (
    <Provider store={store}>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false }} />
      </ThemeProvider>
    </Provider>
  );
}
