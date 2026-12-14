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
   * loading and error states, so the screen keeps its heading (and any other section in it) while
   * the news can't be shown.
   */
  ListHeaderComponent?: ReactElement;
  testID?: string;
};

const Separator = () => <View style={styles.separator} />;

/**
 * The Spaceflight News feed (T24): loads the newest articles with RTK Query and shows them as
 * `DiscoveryCard`s with loading, error (Retry), empty and pull-to-refresh states.
 *
 * - No data yet: a loading state, or the error state once the request has failed.
 * - Data loaded (even an empty list): the FlatList, so pull-to-refresh always works. A refresh keeps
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

  if (data === undefined) {
    return (
      <View style={styles.pending}>
        {ListHeaderComponent}
        {/* `isError` is false while a Retry is in flight, so the spinner replaces the error. */}
        {isError ? (
          <ErrorState
            title="Couldn't load space news"
            message={toAppError(error).message}
            onRetry={() => void refetch()}
            testID={`${testID}-error`}
          />
        ) : (
          <LoadingState message="Loading space news…" testID={`${testID}-loading`} />
        )}
      </View>
    );
  }

  const renderItem: ListRenderItem<DiscoveryItem> = ({ item }) => (
    <DiscoveryCard item={item} isFavourite={false} onPress={() => onPressItem(item)} />
  );

  return (
    <FlatList
      data={data}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      initialNumToRender={INITIAL_CARDS}
      ItemSeparatorComponent={Separator}
      ListHeaderComponent={ListHeaderComponent}
      ListEmptyComponent={
        <EmptyState
          icon="inbox"
          title="No space news right now"
          message="Pull down to check again."
          testID={`${testID}-empty`}
        />
      }
      contentContainerStyle={[styles.content, data.length === 0 && styles.emptyContent]}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => void refresh()}
          tintColor={theme.primary}
          colors={[theme.primary]}
          progressBackgroundColor={theme.surface}
        />
      }
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  /** Loading/error: header on top, the state view fills the rest (same top padding as the list). */
  pending: {
    flex: 1,
    paddingTop: Spacing.three,
  },
  content: {
    paddingVertical: Spacing.three,
  },
  /** Lets the empty state fill the list and centre itself (it uses `flex: 1`). */
  emptyContent: {
    flexGrow: 1,
  },
  separator: {
    height: Spacing.three,
  },
});
