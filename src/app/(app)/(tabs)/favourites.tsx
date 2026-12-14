import { router } from 'expo-router';

import { Screen } from '@/components/ui/screen';
import type { DiscoveryItem } from '@/features/discovery/types';
import { FavouritesList } from '@/features/favourites/components/favourites-list';

/** Opens Details with the item's canonical discovery ID only (e.g. `news-41423`, `apod-2026-12-13`). */
function openDetails(item: DiscoveryItem) {
  router.push({ pathname: '/discovery/[id]', params: { id: item.id } });
}

/** The empty state's Explore action: switches to the Home tab (`/` is the tabs' `index` route). */
function exploreHome() {
  router.navigate('/');
}

/** Favourites (T29): the signed-in user's saved items, from local state only (works offline). */
export default function FavouritesScreen() {
  return (
    // The tab header handles the top inset and the tab bar the bottom one.
    <Screen edges={['left', 'right']}>
      <FavouritesList onPressItem={openDetails} onExplore={exploreHome} />
    </Screen>
  );
}
