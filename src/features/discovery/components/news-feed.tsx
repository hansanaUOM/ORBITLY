import { useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, View, type ListRenderItem } from 'react-native';

import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { Spacing } from '@/constants/theme';
import { DiscoveryCard } from '@/features/discovery/components/discovery-card';
import { useDiscoveryFeed } from '@/features/discovery/hooks/use-discovery-feed';
import type { DiscoveryItem } from '@/features/discovery/types';
import { LastUpdatedNotice } from '@/features/offline/components/last-updated-notice';
import { RefreshFailedNotice } from '@/features/offline/components/refresh-failed-notice';
import { useTheme } from '@/hooks/use-theme';
import { toAppError } from '@/services/api/app-error';

/** Articles requested per load (one page; the API allows up to 100, see `news-api.ts`). */
export { NEWS_FEED_LIMIT } from '@/features/discovery/hooks/use-discovery-feed';

/** Cards are tall (16:9 image + text), so a few fill the first screen. */
const INITIAL_CARDS = 4;

export type NewsFeedProps = {
  /** Called with the pressed article; the screen decides where to navigate. */
  onPressItem: (item: DiscoveryItem) => void;
  /**
   * Rendered above the cards and scrolls with them (e.g. a section heading). Also shown above the
   * loading and error states, so the screen keeps its heading (and any other section in it, such as
   * the APOD highlight) while the news can't be shown. Those states are part of the same scrolling
   * list, so a tall header never pushes Retry out of reach, and the header is never remounted.
   */
  ListHeaderComponent?: ReactElement;
  testID?: string;
};

const Separator = () => <View style={styles.separator} />;

/**
 * The Spaceflight News feed (T24): loads the newest articles with RTK Query and shows them as
 * `DiscoveryCard`s with loading, error (Retry), empty and pull-to-refresh states.
 *
 * Always one FlatList, whatever the state: loading, error and empty are its `ListEmptyComponent`.
 * Keeping one list matters: switching between different containers would remount
 * `ListHeaderComponent`, and RTK Query refetches a failed query when it gains a new subscriber, so a
 * news state change would silently re-request the APOD (T25 independence).
 *
 * Content comes from `useDiscoveryFeed('news')` (T33): live articles when there are any, otherwise
 * the saved list (with a "Last updated" notice) while the request loads, after it failed or when it
 * returned nothing. Loading/error/empty only appear when there are no cards to show at all.
 * - Cards (live or saved) or the empty state: pull-to-refresh, which refetches the news only. A
 *   refresh keeps the current cards visible; if it fails, the cards stay.
 * - T36: when the latest request failed while cards are shown (and the device is online), a
 *   non-blocking "Couldn't update the news" notice with Retry appears above the cards instead of
 *   any error state; it goes away while a retry runs and after a success.
 */
export function NewsFeed({ onPressItem, ListHeaderComponent, testID = 'news-feed' }: NewsFeedProps) {
  const theme = useTheme();
  const feed = useDiscoveryFeed('news');
  const { items, refetch } = feed;
  // Only a pull-to-refresh shows the list's spinner (not background refetches).
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refresh = async () => {
    setIsRefreshing(true);
    try {
      await refetch();
    } finally {
      setIsRefreshing(false);
    }
  };

  const renderItem: ListRenderItem<DiscoveryItem> = ({ item }) => (
    <DiscoveryCard item={item} onPress={() => onPressItem(item)} />
  );

  let emptyState;
  if (feed.isLoading) {
    emptyState = <LoadingState message="Loading space news…" testID={`${testID}-loading`} />;
  } else if (feed.error) {
    // `isError` is false while a Retry is in flight, so the spinner replaces the error.
    emptyState = (
      <ErrorState
        title="Couldn't load space news"
        message={toAppError(feed.error).message}
        onRetry={() => void refetch()}
        testID={`${testID}-error`}
      />
    );
  } else {
    emptyState = (
      <EmptyState
        icon="inbox"
        title="No space news right now"
        message="Pull down to check again."
        testID={`${testID}-empty`}
      />
    );
  }

  // Pull-to-refresh once there is something to show (before that, Retry covers the error state).
  const refreshControl =
    items.length === 0 && !feed.isEmpty ? undefined : (
      <RefreshControl
        refreshing={isRefreshing}
        onRefresh={() => void refresh()}
        tintColor={theme.primary}
        colors={[theme.primary]}
        progressBackgroundColor={theme.surface}
      />
    );

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      initialNumToRender={INITIAL_CARDS}
      ItemSeparatorComponent={Separator}
      ListHeaderComponent={
        // Always this one View, so the screen's header is never remounted when the notice toggles.
        <View>
          {ListHeaderComponent}
          {feed.refreshFailed && (
            <RefreshFailedNotice
              subject="the news"
              onRetry={() => void refetch()}
              style={styles.notice}
              testID={`${testID}-refresh-failed`}
            />
          )}
          {feed.origin === 'cache' && (
            <LastUpdatedNotice
              subject="news"
              savedAt={feed.savedAt}
              style={styles.lastUpdated}
              testID={`${testID}-last-updated`}
            />
          )}
        </View>
      }
      ListEmptyComponent={emptyState}
      contentContainerStyle={[styles.content, items.length === 0 && styles.emptyContent]}
      refreshControl={refreshControl}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: Spacing.three,
  },
  /** Lets the loading/error/empty state fill the list and centre itself (it uses `flex: 1`). */
  emptyContent: {
    flexGrow: 1,
  },
  separator: {
    height: Spacing.three,
  },
  lastUpdated: {
    marginBottom: Spacing.three,
  },
  notice: {
    marginBottom: Spacing.three,
  },
});
