import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { BorderWidth, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

/** Shown under the title: the cards on screen are still usable. Never contains error details. */
export const REFRESH_FAILED_MESSAGE = "You're still viewing saved content.";

/** "Couldn't update the news" (subject e.g. "the news", "the picture of the day"). */
export function getRefreshFailedTitle(subject: string): string {
  return `Couldn't update ${subject}`;
}

export type RefreshFailedNoticeProps = {
  /** What failed to update, with its article: "the news", "the picture of the day". */
  subject: string;
  /** Re-requests the affected source only. */
  onRetry: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Non-blocking notice (T36) shown above a section's cards when its latest refresh failed while
 * saved or earlier-loaded content is still on screen. It never replaces the cards: the section's
 * full error state is only for when there is nothing to show. The text is fixed (no API error
 * text); Retry refetches that one source.
 *
 * Announced politely as an alert when it appears; the Retry button is a separate control.
 */
export function RefreshFailedNotice({ subject, onRetry, style, testID }: RefreshFailedNoticeProps) {
  const theme = useTheme();
  const title = getRefreshFailedTitle(subject);
  return (
    <View
      style={[styles.container, { backgroundColor: theme.surfaceElevated, borderColor: theme.border }, style]}
      testID={testID}>
      <View
        style={styles.row}
        accessible
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${title}. ${REFRESH_FAILED_MESSAGE}`}>
        <Icon name="alert-circle" size={20} color="warning" />
        <View style={styles.text}>
          <ThemedText type="label">{title}</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {REFRESH_FAILED_MESSAGE}
          </ThemedText>
        </View>
      </View>
      <Button
        label="Retry"
        variant="ghost"
        onPress={onRetry}
        accessibilityHint={`Tries to update ${subject} again`}
        testID={testID ? `${testID}-retry` : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingLeft: Spacing.three,
    paddingRight: Spacing.one,
    paddingVertical: Spacing.one,
    borderRadius: Radius.md,
    borderWidth: BorderWidth.default,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  text: {
    flex: 1,
    gap: Spacing.half,
  },
});
