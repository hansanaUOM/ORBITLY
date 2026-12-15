import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Opacity, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { DiscoveryImage } from '@/features/discovery/components/discovery-image';
import { useDiscoveryFeed } from '@/features/discovery/hooks/use-discovery-feed';
import type { DiscoveryItem } from '@/features/discovery/types';
import { LastUpdatedNotice } from '@/features/offline/components/last-updated-notice';
import { RefreshFailedNotice } from '@/features/offline/components/refresh-failed-notice';
import { useTheme } from '@/hooks/use-theme';
import { toAppError } from '@/services/api/app-error';
import { formatDate } from '@/utils/format-date';

/** Days searched for the latest APOD (see `use-discovery-feed.ts`). */
export { APOD_HIGHLIGHT_DAYS } from '@/features/discovery/hooks/use-discovery-feed';

const FEATURED_ASPECT_RATIO = 4 / 3;
const SECTION_TITLE = 'Astronomy Picture of the Day';

export type ApodHighlightProps = {
  /** Called with the featured APOD; the screen decides where to navigate. */
  onPressItem: (item: DiscoveryItem) => void;
  testID?: string;
};

/** Screen-reader label for the featured card: section, title, date and media type. */
export function getApodHighlightLabel(item: DiscoveryItem): string {
  const parts = [`${SECTION_TITLE}${item.mediaType === 'video' ? ', video' : ''}: ${item.title}`];
  const date = formatDate(item.publishedAt);
  if (date) {
    parts.push(date);
  }
  return parts.join('. ');
}

/**
 * Featured APOD section on Home (T25). Owns its own RTK Query request, independent of the news
 * feed: its loading, error (Retry → this query's `refetch` only) and empty states are compact
 * cards, so Home never blanks or blocks the news because of APOD (decision D6).
 *
 * Content comes from `useDiscoveryFeed('apod')` (T33): the newest live picture, otherwise the newest
 * saved one with a "Last updated" notice. T36: if the latest request failed while a picture is
 * shown (online), a non-blocking "Couldn't update the picture of the day" notice with Retry appears
 * above it; the compact error card is only for when there is no picture at all.
 */
export function ApodHighlight({ onPressItem, testID = 'apod-highlight' }: ApodHighlightProps) {
  const feed = useDiscoveryFeed('apod');
  const { refetch } = feed;
  const latest = feed.items[0];

  let content;
  if (latest) {
    content = <FeaturedApod item={latest} onPress={() => onPressItem(latest)} testID={testID} />;
  } else if (feed.isLoading) {
    content = <CompactLoading testID={`${testID}-loading`} />;
  } else if (feed.isEmpty) {
    // A valid but empty response (nothing published in the window): not an error.
    content = (
      <CompactNotice
        icon="moon"
        title="No picture of the day yet"
        message="NASA hasn't published a recent picture. Check again later."
        actionLabel="Check again"
        onAction={() => void refetch()}
        testID={`${testID}-empty`}
      />
    );
  } else {
    // Only reached with an error: `isError` is false while a Retry is in flight, so the loading
    // card replaces this meanwhile.
    content = (
      <CompactNotice
        icon="alert-triangle"
        iconColor="danger"
        title="Couldn't load the picture of the day"
        message={toAppError(feed.error).message}
        actionLabel="Retry"
        onAction={() => void refetch()}
        isAlert
        testID={`${testID}-error`}
      />
    );
  }

  return (
    <View style={styles.section} testID={testID}>
      <ThemedText type="heading" accessibilityRole="header">
        {SECTION_TITLE}
      </ThemedText>
      {latest && feed.refreshFailed && (
        <RefreshFailedNotice
          subject="the picture of the day"
          onRetry={() => void refetch()}
          testID={`${testID}-refresh-failed`}
        />
      )}
      {latest && feed.origin === 'cache' && (
        <LastUpdatedNotice subject="picture" savedAt={feed.savedAt} testID={`${testID}-last-updated`} />
      )}
      {content}
    </View>
  );
}

function FeaturedApod({ item, onPress, testID }: { item: DiscoveryItem; onPress: () => void; testID: string }) {
  const date = formatDate(item.publishedAt);
  const meta = [date, item.mediaType === 'video' ? 'Video' : null].filter(Boolean).join(' · ');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={getApodHighlightLabel(item)}
      accessibilityHint="Opens the details"
      testID={`${testID}-card`}
      style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}>
      <Card padded={false}>
        <DiscoveryImage item={item} aspectRatio={FEATURED_ASPECT_RATIO} placeholderIconSize={56} testID={testID} />
        <View style={styles.body}>
          {meta !== '' && (
            <ThemedText type="label" themeColor="accent">
              {meta}
            </ThemedText>
          )}
          <ThemedText type="heading" numberOfLines={3}>
            {item.title}
          </ThemedText>
          {item.summary !== '' && (
            <ThemedText themeColor="textSecondary" numberOfLines={4}>
              {item.summary}
            </ThemedText>
          )}
          {item.credit ? (
            <ThemedText type="caption" themeColor="textMuted" numberOfLines={1}>
              {`Credit: ${item.credit}`}
            </ThemedText>
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}

function CompactLoading({ testID }: { testID: string }) {
  const theme = useTheme();
  return (
    <Card>
      <View
        style={styles.row}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Loading the picture of the day…"
        accessibilityState={{ busy: true }}
        testID={testID}>
        <ActivityIndicator color={theme.primary} />
        <ThemedText themeColor="textSecondary">Loading the picture of the day…</ThemedText>
      </View>
    </Card>
  );
}

type CompactNoticeProps = {
  icon: 'alert-triangle' | 'moon';
  iconColor?: 'danger' | 'textMuted';
  title: string;
  message: string;
  actionLabel: string;
  onAction: () => void;
  /** Announced as an alert (errors). */
  isAlert?: boolean;
  testID: string;
};

/** Small card with an icon, text and one action: APOD errors and the empty state. */
function CompactNotice({
  icon,
  iconColor = 'textMuted',
  title,
  message,
  actionLabel,
  onAction,
  isAlert = false,
  testID,
}: CompactNoticeProps) {
  return (
    <Card style={styles.notice} testID={testID}>
      <View style={styles.row}>
        <Icon name={icon} size={24} color={iconColor} />
        <View
          style={styles.noticeText}
          accessible
          accessibilityRole={isAlert ? 'alert' : undefined}
          accessibilityLiveRegion={isAlert ? 'polite' : undefined}>
          <ThemedText type="label">{title}</ThemedText>
          <ThemedText type="caption" themeColor="textSecondary">
            {message}
          </ThemedText>
        </View>
      </View>
      <Button label={actionLabel} onPress={onAction} variant="secondary" style={styles.noticeAction} />
    </Card>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: Spacing.two,
  },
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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  notice: {
    gap: Spacing.three,
  },
  noticeText: {
    flex: 1,
    gap: Spacing.half,
  },
  noticeAction: {
    alignSelf: 'flex-start',
  },
});
