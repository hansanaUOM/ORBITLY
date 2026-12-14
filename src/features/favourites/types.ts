import type { DiscoveryItem } from '@/features/discovery/types';

/** A saved discovery: the full item snapshot (so it renders offline) and when it was saved. */
export type FavouriteEntry = {
  item: DiscoveryItem;
  /** ISO 8601 timestamp of when the user saved it. Kept unchanged while the item stays saved. */
  savedAt: string;
};
