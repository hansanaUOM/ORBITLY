import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { ThemedText } from '@/components/themed-text';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Motion, Opacity, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { DiscoveryImage, SOURCE_ICONS } from '@/features/discovery/components/discovery-image';
import type { DiscoveryItem, DiscoverySource } from '@/features/discovery/types';
import { FavouriteButton } from '@/features/favourites/components/favourite-button';
import { selectIsFavourite } from '@/features/favourites/favourites-slice';
import { useTheme } from '@/hooks/use-theme';
import { useAppSelector } from '@/store/hooks';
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
 * Summary of a discovery item (news article or APOD), used by Home and Favourites. Data and
 * navigation come from props; the favourite state comes from the favourites slice (T28).
 *
 * Two independent controls, side by side (never nested, so each is its own accessible button):
 * - the card itself → `onPress` (opens Details), labelled with the whole summary;
 * - the `FavouriteButton`, drawn over the image's top-right corner → toggles the favourite only.
 *
 * Press feedback (T42): while a finger is down the whole card (with its heart) shrinks slightly and
 * eases back on release. It is driven by the card button's own press-in/press-out (no extra
 * handlers or nested pressables); press-out also fires when a press is cancelled (e.g. by scrolling),
 * so the card never stays shrunk. With "reduce motion" on, only the existing opacity feedback is used.
 *
 * Image: `DiscoveryImage` (expo-image with disk cache; themed placeholder when there is no image or
 * it fails to load; play marker for videos).
 */
export function DiscoveryCard({ item, onPress, style, testID = 'discovery-card' }: DiscoveryCardProps) {
  const theme = useTheme();
  const isFavourite = useAppSelector(selectIsFavourite(item.id));
  const date = formatDate(item.publishedAt);
  // News: publisher + date. APOD: date only (the badge already says NASA APOD).
  const meta = [item.source === 'news' ? item.sourceName : null, date].filter(Boolean).join(' · ');
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const pressIn = () => {
    if (!reduceMotion) {
      scale.set(withTiming(Motion.pressScale, { duration: Motion.pressInMs }));
    }
  };
  // Press-out also fires for a cancelled press, so the card always returns to scale 1.
  const pressOut = () => {
    scale.set(reduceMotion ? 1 : withTiming(1, { duration: Motion.pressOutMs }));
  };

  return (
    <Animated.View style={[style, animatedStyle]} testID={`${testID}-container`}>
      <Pressable
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        accessibilityRole="button"
        accessibilityLabel={getDiscoveryCardLabel(item, isFavourite)}
        accessibilityHint="Opens the details"
        testID={testID}
        style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}>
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
            </View>

            <ThemedText type="heading" numberOfLines={TITLE_LINES} testID={`${testID}-title`}>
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
      {/* A sibling of the card's Pressable (not inside it): tapping it never opens Details. */}
      <FavouriteButton
        item={item}
        appearance="overlay"
        style={styles.favourite}
        testID={`${testID}-favourite`}
      />
    </Animated.View>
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
    gap: Spacing.two,
  },
  /** Over the image's top-right corner (the image is the card's first child). */
  favourite: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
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
