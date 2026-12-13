import { Colors, DefaultColorScheme, type ThemeColors } from '@/constants/theme';

/**
 * Returns the active colour palette.
 *
 * Orbitly is dark-first (decision D8), so the palette does not follow the device setting.
 * This is deliberate: `userInterfaceStyle` in app.json only takes effect in native builds, not in
 * Expo Go. A future dark-mode toggle (bonus T42) would select the scheme here.
 */
export function useTheme(): ThemeColors {
  return Colors[DefaultColorScheme];
}
