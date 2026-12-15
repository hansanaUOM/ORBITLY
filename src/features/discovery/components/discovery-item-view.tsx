import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { Screen } from '@/components/ui/screen';
import { DiscoveryDetails } from '@/features/discovery/components/discovery-details';
import type { DiscoveryItemState, DiscoveryNotFoundReason } from '@/features/discovery/hooks/use-discovery-item';

const NOT_FOUND_MESSAGES: Record<DiscoveryNotFoundReason, string> = {
  'invalid-id': "This link doesn't point to a valid discovery.",
  missing: "This item doesn't exist or is no longer available.",
  unusable: "The server didn't return this item. It may be unavailable right now.",
  offline: "This item isn't saved on this device. Connect to the internet to load it.",
};

export const OFFLINE_NOT_FOUND_TITLE = 'Not available offline';

export type DiscoveryItemViewProps = {
  /** From `useDiscoveryItem(id)`. */
  state: DiscoveryItemState;
  /** Leaves the Details screen (the header's back button does the same). */
  onBack: () => void;
};

/**
 * The Details screen body for each resolver state (T26). Stack screen with a header, so the
 * top inset is handled by the header (CLAUDE.md §3.6 safe-area edges).
 */
export function DiscoveryItemView({ state, onBack }: DiscoveryItemViewProps) {
  const edges = ['left', 'right', 'bottom'] as const;

  switch (state.status) {
    case 'ready':
      return (
        <Screen scrollable edges={edges}>
          {/* Keyed by ID: a different item never inherits the previous one's image/link state. */}
          <DiscoveryDetails key={state.item.id} item={state.item} />
        </Screen>
      );
    case 'loading':
      return (
        <Screen edges={edges}>
          <LoadingState message="Loading details…" testID="discovery-loading" />
        </Screen>
      );
    case 'error':
      return (
        <Screen edges={edges}>
          <ErrorState
            title="Couldn't load this item"
            message={state.error.message}
            onRetry={state.retry}
            testID="discovery-error"
          />
        </Screen>
      );
    case 'not-found':
      return (
        <Screen edges={edges}>
          <EmptyState
            icon={state.reason === 'offline' ? 'wifi-off' : 'search'}
            title={state.reason === 'offline' ? OFFLINE_NOT_FOUND_TITLE : 'Content not found'}
            message={NOT_FOUND_MESSAGES[state.reason]}
            action={state.retry ? { label: 'Try again', onPress: state.retry } : { label: 'Go back', onPress: onBack }}
            testID="discovery-not-found"
          />
        </Screen>
      );
  }
}
