import { selectIsOnline } from '@/features/offline/connectivity-slice';
import { useAppSelector } from '@/store/hooks';

/**
 * Current connectivity from Redux: `true` online, `false` offline, `null` unknown. Reads the state
 * kept by the root layout's single NetInfo subscription; it never subscribes to NetInfo itself.
 */
export function useIsOnline(): boolean | null {
  return useAppSelector(selectIsOnline);
}
