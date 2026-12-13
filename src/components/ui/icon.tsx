// Root (dynamic-loading) entry: the font is bundled by Metro and registered at runtime via
// expo-font, which is the only entry that works in Expo Go. Do not switch to `/static`.
import { Feather, type FeatherIconName } from '@react-native-vector-icons/feather';

import { type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Feather glyph names accepted by `Icon`. */
export type IconName = FeatherIconName;

/** Default icon size in dp: matches the `body` line height, and fits inside the 48 dp touch target. */
export const DefaultIconSize = 24;

export type IconProps = {
  name: IconName;
  /** Icon size in dp. Defaults to `DefaultIconSize` (24). */
  size?: number;
  /** Palette colour key. Defaults to `text`. */
  color?: ThemeColor;
  /**
   * Accessibility label. Omit for decorative icons (hidden from screen readers);
   * an interactive parent (e.g. IconButton) should carry the label instead.
   */
  accessibilityLabel?: string;
  testID?: string;
};

/** The only place Orbitly renders icons. Screens and components must use this, not the icon package. */
export function Icon({ name, size = DefaultIconSize, color = 'text', accessibilityLabel, testID }: IconProps) {
  const theme = useTheme();
  const isDecorative = accessibilityLabel === undefined;

  return (
    <Feather
      name={name}
      size={size}
      color={theme[color]}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={isDecorative ? undefined : 'image'}
      accessibilityElementsHidden={isDecorative}
      importantForAccessibility={isDecorative ? 'no-hide-descendants' : 'auto'}
    />
  );
}
