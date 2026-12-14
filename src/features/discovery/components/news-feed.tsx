import { useState, type ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, View, type ListRenderItem } from 'react-native';

import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { Spacing } from '@/constants/theme';
import { DEFAULT_NEWS_LIMIT, useGetNewsArticlesQuery } from '@/features/discovery/api/news-api';
import { DiscoveryCard } from '@/features/discovery/components/discovery-card';
import type { DiscoveryItem } from '@/features/discovery/types';
import { useTheme } from '@/hooks/use-theme';
import { toAppError } from '@/services/api/app-error';

/** Articles requested per load (one page; the API allows up to 100, see `news-api.ts`). */
export const NEWS_FEED_LIMIT = DEFAULT_NEWS_LIMIT;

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
 * - No data yet: a loading state, or the error state once the request has failed.
 * - Data loaded (even an empty list): cards (or the empty state) with pull-to-refresh. A refresh keeps
 *   the current cards visible; if it fails, RTK Query keeps the last successful list.
 */
export function NewsFeed({ onPressItem, ListHeaderComponent, testID = 'news-feed' }: NewsFeedProps) {
  const theme = useTheme();
  const { data, error, isError, refetch } = useGetNewsArticlesQuery({ limit: NEWS_FEED_LIMIT });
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
    <DiscoveryCard item={item} isFavourite={false} onPress={() => onPressItem(item)} />
  );

  let emptyState;
  if (data !== undefined) {
    emptyState = (
      <EmptyState
        icon="inbox"
        title="No space news right now"
        message="Pull down to check again."
        testID={`${testID}-empty`}
      />
    );
  } else if (isError) {
    // `isError` is false while a Retry is in flight, so the spinner replaces the error.
    emptyState = (
      <ErrorState
        title="Couldn't load space news"
        message={toAppError(error).message}
        onRetry={() => void refetch()}
        testID={`${testID}-error`}
      />
    );
  } else {
    emptyState = <LoadingState message="Loading space news…" testID={`${testID}-loading`} />;
  }
  const items = data ?? [];

  // Pull-to-refresh once there is a result (before that, Retry covers the error state).
  const refreshControl =
    data === undefined ? undefined : (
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
      ListHeaderComponent={ListHeaderComponent}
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
});
