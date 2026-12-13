import { Text, type TextProps } from 'react-native';

import { Typography, type ThemeColor, type TypographyVariant } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  /** Typography role. Defaults to `body`. */
  type?: TypographyVariant;
  /** Palette colour for the text. Defaults to `text`. */
  themeColor?: ThemeColor;
};

export function ThemedText({ style, type = 'body', themeColor = 'text', ...rest }: ThemedTextProps) {
  const theme = useTheme();

  return <Text style={[Typography[type], { color: theme[themeColor] }, style]} {...rest} />;
}
