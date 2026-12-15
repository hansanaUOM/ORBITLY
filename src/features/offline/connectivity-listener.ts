import NetInfo from '@react-native-community/netinfo';
import { useEffect } from 'react';

import { connectivityChanged, toIsOnline } from '@/features/offline/connectivity-slice';
import type { AppDispatch } from '@/store';
import { useAppDispatch } from '@/store/hooks';

/**
 * Subscribes to NetInfo and dispatches every mapped state (`true`/`false`/`null`) to the given store's
 * `dispatch`. NetInfo delivers the current state soon after subscribing, then every change; no
 * polling or extra requests. Returns an unsubscribe function (idempotent).
 *
 * NetInfo may deliver the initial state through a promise that is not cancelled by unsubscribing,
 * so events after cleanup are ignored here: a stopped listener never dispatches again.
 */
export function startConnectivityListener(dispatch: AppDispatch): () => void {
  let active = true;
  const unsubscribe = NetInfo.addEventListener((state) => {
    if (active) {
      dispatch(connectivityChanged(toIsOnline(state)));
    }
  });
  return () => {
    if (!active) {
      return;
    }
    active = false;
    unsubscribe();
  };
}

/**
 * Monitors connectivity for as long as the calling component is mounted. Used once, by the root
 * layout. Resubscribes only if the store's `dispatch` changes (old subscription removed first).
 */
export function useConnectivityMonitoring(): void {
  const dispatch = useAppDispatch();
  useEffect(() => startConnectivityListener(dispatch), [dispatch]);
}
