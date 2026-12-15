import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { IconButton } from '@/components/ui/icon-button';
import { Motion } from '@/constants/theme';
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
 *
 * Feedback animation (T42): a press that adds the item makes the button pop (grow, then settle);
 * one that removes it makes it dip (shrink, then settle). The animation is cosmetic only:
 * - the toggle is dispatched first, and the selected look, label and state come from Redux, so
 *   they are correct immediately, whatever the animation is doing;
 * - each press replaces any running animation, and every sequence ends at scale 1, so rapid taps
 *   can't leave the heart enlarged or shrunk;
 * - it runs only on the user's press, never on state changes from elsewhere (e.g. favourites
 *   loading after sign-in), so lists don't flash;
 * - with the system "reduce motion" setting on, there is no animation (`useReducedMotion`).
 */
export function FavouriteButton({ item, appearance = 'plain', style, testID = 'favourite-button' }: FavouriteButtonProps) {
  const theme = useTheme();
  const dispatch = useAppDispatch();
  const isFavourite = useAppSelector(selectIsFavourite(item.id));
  const hydrated = useAppSelector(selectFavouritesHydrated);
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));

  const backdrop = appearance === 'overlay' && !isFavourite ? { backgroundColor: theme.overlay } : null;

  const onPress = () => {
    const adding = !isFavourite;
    dispatch(toggleFavourite(item));
    if (reduceMotion) {
      scale.set(1);
      return;
    }
    // `set()` rather than `.value =`: the React Compiler (enabled in app.json) treats hook results
    // as immutable, and Reanimated 4 provides get/set for this case.
    scale.set(
      withSequence(
        withTiming(adding ? Motion.favouriteAddScale : Motion.favouriteRemoveScale, {
          duration: Motion.favouriteOutMs,
          easing: Easing.out(Easing.quad),
        }),
        withTiming(1, { duration: Motion.favouriteBackMs, easing: Easing.inOut(Easing.quad) })
      )
    );
  };

  return (
    // The wrapper takes the layout style (e.g. absolute position on a card) and the scale; the
    // button inside keeps its own ≥ 48 dp touch target, label and state.
    <Animated.View style={[style, animatedStyle]} testID={`${testID}-animated`}>
      <IconButton
        icon="heart"
        accessibilityLabel={getFavouriteButtonLabel(item.title, isFavourite)}
        accessibilityHint={hydrated ? undefined : 'Your favourites are still loading'}
        selected={isFavourite}
        disabled={!hydrated}
        color={isFavourite ? 'onPrimary' : appearance === 'overlay' ? 'text' : 'textSecondary'}
        onPress={onPress}
        style={backdrop}
        testID={testID}
      />
    </Animated.View>
  );
}
