import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { BorderWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type CardProps = {
  children: ReactNode;
  /** Apply the standard inner padding (`Spacing.three`). Set `false` for edge-to-edge images. */
  padded?: boolean;
  /** Layout only (margins, gap, flex). Colours, radius and outline come from the theme. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Presentational surface for grouped content (discovery items, profile sections).
 * Not pressable: interactive cards (e.g. DiscoveryCard, T23) wrap it in their own Pressable.
 */
export function Card({ children, padded = true, style, testID }: CardProps) {
  const theme = useTheme();

  return (
    <View
      testID={testID}
      style={[
        styles.card,
        // `border` is a decorative outline here; the card's content carries its own contrast.
        { backgroundColor: theme.surface, borderColor: theme.border },
        padded && styles.padded,
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radius.md,
    borderWidth: BorderWidth.default,
    // Keeps images and other children inside the rounded corners.
    overflow: 'hidden',
  },
  padded: {
    padding: Spacing.three,
  },
});
