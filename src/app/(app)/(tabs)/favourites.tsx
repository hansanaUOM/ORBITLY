import { EmptyState } from '@/components/ui/state-views';
import { Screen } from '@/components/ui/screen';

// Placeholder (T09 navigation skeleton). The favourites list is built in T29.
export default function FavouritesScreen() {
  return (
    // The tab header handles the top inset and the tab bar the bottom one.
    <Screen edges={['left', 'right']}>
      <EmptyState icon="heart" title="Favourites" message="Your saved discoveries will appear here." />
    </Screen>
  );
}
