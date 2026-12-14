import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Opacity, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { DiscoveryImage, SOURCE_ICONS } from '@/features/discovery/components/discovery-image';
import type { DiscoveryItem, DiscoverySource } from '@/features/discovery/types';
import { useTheme } from '@/hooks/use-theme';
import { formatDate } from '@/utils/format-date';

/** Thumbnail shape: width follows the card (any screen size), height follows the ratio. */
const IMAGE_ASPECT_RATIO = 16 / 9;
const TITLE_LINES = 3;
const SUMMARY_LINES = 3;

const SOURCE_LABELS: Record<DiscoverySource, string> = {
  news: 'News',
  apod: 'APOD',
};

export type DiscoveryCardProps = {
  item: DiscoveryItem;
  /** Shows the favourite indicator. The card only displays it; toggling happens elsewhere. */
  isFavourite: boolean;
  /** Called when the card is pressed (e.g. to open the Details screen). */
  onPress: () => void;
  /** Layout only (margins, width). Colours and shape come from the theme. */
  style?: StyleProp<ViewStyle>;
  /** Prefix for the card's test IDs. Defaults to `discovery-card`. */
  testID?: string;
};

/** "News" / "APOD" (+ " video") label used by the badge and the screen-reader label. */
export function getSourceLabel(item: DiscoveryItem): string {
  const label = SOURCE_LABELS[item.source];
  return item.mediaType === 'video' ? `${label} video` : label;
}

/**
 * One label for the whole card, so a screen reader announces it as a single button:
 * source, title, publisher (news), date and favourite state. The summary is left out to keep the
 * announcement short; the Details screen reads the full text.
 */
export function getDiscoveryCardLabel(item: DiscoveryItem, isFavourite: boolean): string {
  const parts = [`${getSourceLabel(item)}: ${item.title}`];
  if (item.source === 'news') {
    parts.push(item.sourceName);
  }
  const date = formatDate(item.publishedAt);
  if (date) {
    parts.push(date);
  }
  if (isFavourite) {
    parts.push('In favourites');
  }
  return parts.join('. ');
}

/**
 * Pressable summary of a discovery item (news article or APOD), used by Home and Favourites.
 * Presentational only: data, favourite state and navigation come from props.
 *
 * Image: `DiscoveryImage` (expo-image with disk cache; themed placeholder when there is no image or
 * it fails to load; play marker for videos).
 */
export function DiscoveryCard({ item, isFavourite, onPress, style, testID = 'discovery-card' }: DiscoveryCardProps) {
  const theme = useTheme();
  const date = formatDate(item.publishedAt);
  // News: publisher + date. APOD: date only (the badge already says NASA APOD).
  const meta = [item.source === 'news' ? item.sourceName : null, date].filter(Boolean).join(' · ');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={getDiscoveryCardLabel(item, isFavourite)}
      accessibilityHint="Opens the details"
      testID={testID}
      style={({ pressed }) => [styles.pressable, pressed && styles.pressed, style]}>
      <Card padded={false}>
        <DiscoveryImage item={item} aspectRatio={IMAGE_ASPECT_RATIO} testID={testID} />

        <View style={styles.body}>
          <View style={styles.metaRow}>
            <View style={[styles.badge, { backgroundColor: theme.surfaceElevated }]} testID={`${testID}-source`}>
              <Icon name={SOURCE_ICONS[item.source]} size={14} color="accent" />
              <ThemedText type="label" themeColor="accent">
                {getSourceLabel(item)}
              </ThemedText>
            </View>
            {isFavourite && <Icon name="heart" size={20} color="primary" testID={`${testID}-favourite`} />}
          </View>

          <ThemedText type="heading" numberOfLines={TITLE_LINES}>
            {item.title}
          </ThemedText>

          {meta !== '' && (
            <ThemedText type="caption" themeColor="textMuted" numberOfLines={1}>
              {meta}
            </ThemedText>
          )}

          {item.summary !== '' && (
            <ThemedText themeColor="textSecondary" numberOfLines={SUMMARY_LINES}>
              {item.summary}
            </ThemedText>
          )}
        </View>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    minHeight: TouchTarget,
    borderRadius: Radius.md,
  },
  pressed: {
    opacity: Opacity.pressed,
  },
  body: {
    padding: Spacing.three,
    gap: Spacing.two,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.half,
    borderRadius: Radius.sm,
  },
});
