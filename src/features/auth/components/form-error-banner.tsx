import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { BorderWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type FormErrorBannerProps = {
  /** A safe, user-facing message (never raw server or storage details). */
  message: string;
  testID?: string;
};

/**
 * Form-level error (e.g. failed sign-in) shown above the submit button. Announced to screen readers
 * as an alert. Field-level validation errors belong on the TextFields, not here.
 * Contrast: `danger` text on `surface` is 6.24:1; the `danger` outline is ≥ 3:1.
 */
export function FormErrorBanner({ message, testID }: FormErrorBannerProps) {
  const theme = useTheme();

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: theme.surface, borderColor: theme.danger }]}>
      <Icon name="alert-circle" size={20} color="danger" />
      <ThemedText themeColor="danger" style={styles.message}>
        {message}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.md,
    borderWidth: BorderWidth.default,
  },
  message: {
    flex: 1,
  },
});
