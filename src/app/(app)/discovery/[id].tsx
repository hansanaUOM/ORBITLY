import { router, useLocalSearchParams } from 'expo-router';

import { DiscoveryItemView } from '@/features/discovery/components/discovery-item-view';
import { useDiscoveryItem } from '@/features/discovery/hooks/use-discovery-item';

/** Leaves Details; a deep-linked Details screen (nothing to go back to) returns to Home. */
function goBack() {
  if (router.canGoBack()) {
    router.back();
  } else {
    router.replace('/');
  }
}

// Details (T26): receives only the canonical discovery ID (`news-41423`, `apod-2026-12-13`).
// Validation, cache lookup and fetching live in `useDiscoveryItem`; rendering in the feature.
export default function DiscoveryDetailsScreen() {
  const { id } = useLocalSearchParams<'/discovery/[id]'>();
  const state = useDiscoveryItem(id);

  return <DiscoveryItemView state={state} onBack={goBack} />;
}
