import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon, type IconName } from '@/components/ui/icon';
import { BorderWidth, Radius, Spacing, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

type BannerTone = {
  icon: IconName;
  /** Icon, outline and (for errors) text colour. */
  color: ThemeColor;
  textColor: ThemeColor;
  /** Errors are announced as alerts; informational notices are not. */
  role: 'alert' | undefined;
};

const ERROR_TONE: BannerTone = { icon: 'alert-circle', color: 'danger', textColor: 'danger', role: 'alert' };
const INFO_TONE: BannerTone = { icon: 'info', color: 'accent', textColor: 'text', role: undefined };

function FormBanner({ tone, children, testID }: { tone: BannerTone; children: ReactNode; testID?: string }) {
  const theme = useTheme();

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole={tone.role}
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: theme.surface, borderColor: theme[tone.color] }]}>
      <Icon name={tone.icon} size={20} color={tone.color} />
      <View style={styles.message}>{children}</View>
    </View>
  );
}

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
  return (
    <FormBanner tone={ERROR_TONE} testID={testID}>
      <ThemedText themeColor={ERROR_TONE.textColor}>{message}</ThemedText>
    </FormBanner>
  );
}

export type FormInfoBannerProps = {
  title: string;
  message: string;
  testID?: string;
};

/**
 * Neutral informational notice (e.g. "registration is simulated"). Deliberately not styled or
 * announced as an error: cyan `info` icon and outline, normal text colours, no `alert` role.
 * Contrast: `text` 15.99:1 and `textSecondary` 9.32:1 on `surface`; `accent` outline ≥ 3:1.
 */
export function FormInfoBanner({ title, message, testID }: FormInfoBannerProps) {
  return (
    <FormBanner tone={INFO_TONE} testID={testID}>
      <ThemedText type="label">{title}</ThemedText>
      <ThemedText type="caption" themeColor="textSecondary">
        {message}
      </ThemedText>
    </FormBanner>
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
    gap: Spacing.half,
  },
});
