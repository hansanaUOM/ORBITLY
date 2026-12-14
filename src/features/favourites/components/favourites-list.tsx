import type { ListRenderItem } from 'react-native';
import { FlatList, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { EmptyState, LoadingState } from '@/components/ui/state-views';
import { Spacing } from '@/constants/theme';
import { DiscoveryCard } from '@/features/discovery/components/discovery-card';
import type { DiscoveryItem } from '@/features/discovery/types';
import {
  selectFavourites,
  selectFavouritesHydrated,
  selectFavouritesReadFailed,
} from '@/features/favourites/favourites-slice';
import { useAppSelector } from '@/store/hooks';

/** Cards are tall (16:9 image + text), so a few fill the first screen. */
const INITIAL_CARDS = 4;

export const FAVOURITES_EMPTY_TITLE = 'No favourites yet';
export const FAVOURITES_EMPTY_MESSAGE = 'Explore space news and astronomy pictures, then save the ones you love.';
export const FAVOURITES_UNREADABLE_TITLE = 'Couldn’t load your favourites';
export const FAVOURITES_UNREADABLE_MESSAGE =
  'Your saved items couldn’t be read on this device. Restart Orbitly to try again.';

export type FavouritesListProps = {
  /** Called with the pressed item; the screen decides where to navigate (Details). */
  onPressItem: (item: DiscoveryItem) => void;
  /** The empty state's Explore action; the screen navigates to Home. */
  onExplore: () => void;
  testID?: string;
};

const Separator = () => <View style={styles.separator} />;

/** "1 saved item" / "3 saved items", above the cards. */
export function getSavedCountLabel(count: number): string {
  return `${count} saved ${count === 1 ? 'item' : 'items'} · newest first`;
}

/**
 * The signed-in user's favourites (T29): every saved news and APOD snapshot, newest saved first,
 * read from the T27 slice only. No network request is made, so the list works offline.
 *
 * - Before the user's favourites are loaded: a loading state (never "No favourites yet" while a
 *   saved list may still arrive).
 * - Loaded, none saved: an empty state with an Explore action. If the stored list couldn't be read
 *   (storage error, T27 `persistable: false`), it says so instead of claiming there are none.
 * - Loaded: `DiscoveryCard`s. Each card's own heart (T28) removes the item; the selector then drops
 *   it from the list straight away.
 *
 * One FlatList in every state (like `NewsFeed`), so switching states never nests scroll views.
 */
export function FavouritesList({ onPressItem, onExplore, testID = 'favourites-list' }: FavouritesListProps) {
  const hydrated = useAppSelector(selectFavouritesHydrated);
  const readFailed = useAppSelector(selectFavouritesReadFailed);
  const favourites = useAppSelector(selectFavourites);
  // Defensive: the selector is already empty before hydration (and for a previous user).
  const items = hydrated ? favourites : [];

  const renderItem: ListRenderItem<DiscoveryItem> = ({ item }) => (
    <DiscoveryCard item={item} onPress={() => onPressItem(item)} testID={`${testID}-card-${item.id}`} />
  );

  let emptyState;
  if (!hydrated) {
    emptyState = <LoadingState message="Loading your favourites…" testID={`${testID}-loading`} />;
  } else if (readFailed) {
    emptyState = (
      <EmptyState
        icon="alert-triangle"
        title={FAVOURITES_UNREADABLE_TITLE}
        message={FAVOURITES_UNREADABLE_MESSAGE}
        action={{ label: 'Explore', onPress: onExplore }}
        testID={`${testID}-unreadable`}
      />
    );
  } else {
    emptyState = (
      <EmptyState
        icon="heart"
        title={FAVOURITES_EMPTY_TITLE}
        message={FAVOURITES_EMPTY_MESSAGE}
        action={{ label: 'Explore', onPress: onExplore }}
        testID={`${testID}-empty`}
      />
    );
  }

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      initialNumToRender={INITIAL_CARDS}
      ItemSeparatorComponent={Separator}
      ListHeaderComponent={
        items.length > 0 ? (
          <ThemedText type="caption" themeColor="textMuted" style={styles.count} testID={`${testID}-count`}>
            {getSavedCountLabel(items.length)}
          </ThemedText>
        ) : undefined
      }
      ListEmptyComponent={emptyState}
      contentContainerStyle={[styles.content, items.length === 0 && styles.emptyContent]}
      testID={testID}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: Spacing.three,
  },
  /** Lets the loading/empty state fill the list and centre itself (it uses `flex: 1`). */
  emptyContent: {
    flexGrow: 1,
  },
  count: {
    marginBottom: Spacing.three,
  },
  separator: {
    height: Spacing.three,
  },
});
