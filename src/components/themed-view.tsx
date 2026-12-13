import { View, type ViewProps } from 'react-native';

import { type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Palette colours intended for use as view backgrounds. */
export type SurfaceColor = Extract<ThemeColor, 'background' | 'surface' | 'surfaceElevated' | 'overlay'>;

export type ThemedViewProps = ViewProps & {
  /** Background colour from the palette. Defaults to `background`. */
  type?: SurfaceColor;
};

export function ThemedView({ style, type = 'background', ...rest }: ThemedViewProps) {
  const theme = useTheme();

  return <View style={[{ backgroundColor: theme[type] }, style]} {...rest} />;
}
