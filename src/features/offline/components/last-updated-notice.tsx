import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import { formatDateTime } from '@/utils/format-date';

/** "Saved news · Last updated 14 Dec 2026, 10:30" (local time); no time if it can't be read. */
export function getLastUpdatedText(subject: string, savedAt: string | null): string {
  const when = formatDateTime(savedAt);
  return when ? `Saved ${subject} · Last updated ${when}` : `Saved ${subject} · Last updated time unknown`;
}

export type LastUpdatedNoticeProps = {
  /** What was saved, e.g. "news" or "picture". */
  subject: string;
  /** The saved list's `savedAt` (ISO 8601). */
  savedAt: string | null;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Shown above a section while it displays its saved (cached) list instead of live data (T33), so
 * the time reads as the last saved update, not "now". Read as one piece of text.
 */
export function LastUpdatedNotice({ subject, savedAt, style, testID }: LastUpdatedNoticeProps) {
  const text = getLastUpdatedText(subject, savedAt);
  return (
    <View style={[styles.row, style]} accessible accessibilityLabel={text} testID={testID}>
      <Icon name="clock" size={16} color="textMuted" />
      <ThemedText type="caption" themeColor="textSecondary" style={styles.text}>
        {text}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  text: {
    flexShrink: 1,
  },
});
