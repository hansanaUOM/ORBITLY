import type { StyleProp, ViewStyle } from 'react-native';

import { IconButton } from '@/components/ui/icon-button';
import type { DiscoveryItem } from '@/features/discovery/types';
import {
  selectFavouritesHydrated,
  selectIsFavourite,
  toggleFavourite,
} from '@/features/favourites/favourites-slice';
import { useTheme } from '@/hooks/use-theme';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

/** Screen-reader label: says what pressing will do, and for which item. */
export function getFavouriteButtonLabel(title: string, isFavourite: boolean): string {
  return isFavourite ? `Remove "${title}" from favourites` : `Add "${title}" to favourites`;
}

export type FavouriteButtonProps = {
  /** The item to save; its full snapshot is stored (T27), so it can be shown offline later. */
  item: DiscoveryItem;
  /**
   * `plain` (default): on a screen background (Details). `overlay`: drawn over an image (cards),
   * with a dark translucent backdrop so the outline heart stays visible on any picture.
   */
  appearance?: 'plain' | 'overlay';
  /** Layout only (margins, positioning). */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Heart toggle (T28) for one discovery item, wired to the T27 favourites slice; it never touches
 * storage (the persistence listener saves the change for the signed-in user).
 *
 * - Not saved: outline heart. Saved: heart on a filled `primary` circle (Feather has no filled
 *   heart, so the filled circle carries the "selected" look), announced as selected.
 * - Disabled (dimmed, announced as disabled) until the signed-in user's favourites are loaded, so a
 *   tap is never silently ignored while they load.
 * - Its own button (≥ 48 dp): never nest it inside another pressable.
 */
export function FavouriteButton({ item, appearance = 'plain', style, testID = 'favourite-button' }: FavouriteButtonProps) {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const isFavourite = useAppSelector(selectIsFavourite(item.id));
  const hydrated = useAppSelector(selectFavouritesHydrated);

  const backdrop = appearance === 'overlay' && !isFavourite ? { backgroundColor: theme.overlay } : null;

  return (
    <IconButton
      icon="heart"
      accessibilityLabel={getFavouriteButtonLabel(item.title, isFavourite)}
      accessibilityHint={hydrated ? undefined : 'Your favourites are still loading'}
      selected={isFavourite}
      disabled={!hydrated}
      color={isFavourite ? 'onPrimary' : appearance === 'overlay' ? 'text' : 'textSecondary'}
      onPress={() => dispatch(toggleFavourite(item))}
      style={[backdrop, style]}
      testID={testID}
    />
  );
}
