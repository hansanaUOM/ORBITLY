import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Radius, Spacing } from '@/constants/theme';
import type { DiscoveryItem, DiscoverySource } from '@/features/discovery/types';
import { useTheme } from '@/hooks/use-theme';

/**
 * expo-image cache policy for every discovery picture (cards, the APOD highlight, Details). The
 * documented `memory-disk` keeps a decoded copy in memory (instant when returning to a screen) and
 * stores the downloaded file on disk, so a picture loaded once can be shown again offline. The
 * placeholder covers pictures that were never loaded or are no longer cached.
 */
export const DISCOVERY_IMAGE_CACHE_POLICY = 'memory-disk' as const;

/** Icon per source: the badge in `DiscoveryCard` and the image placeholder. */
export const SOURCE_ICONS: Record<DiscoverySource, IconName> = {
  news: 'file-text',
  apod: 'aperture',
};

export type DiscoveryImageProps = {
  item: DiscoveryItem;
  /** Width / height. Width follows the parent, so the image scales with the screen. */
  aspectRatio: number;
  /** Size of the source icon in the placeholder. Defaults to 40. */
  placeholderIconSize?: number;
  /** Prefix for test IDs: `-image`, `-image-fallback`, `-video`. */
  testID: string;
};

/**
 * The picture area of a discovery item (T23, shared with the APOD highlight in T25).
 *
 * - expo-image with an explicit memory + disk cache (previously seen images work offline) and
 *   `recyclingKey`, so recycled list rows never show the previous item's picture while loading.
 * - A themed placeholder (the source icon) when `imageUrl` is `null` or the image fails to load. The
 *   failed URL is remembered, so a reused view showing another item tries that item's image.
 * - Videos get a play marker. `imageUrl` is never a video (normalisers, T20), only its still frame.
 * - Decorative: the pressable parent's label describes the item.
 */
export function DiscoveryImage({ item, aspectRatio, placeholderIconSize = 40, testID }: DiscoveryImageProps) {
  const theme = useTheme();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = item.imageUrl !== null && item.imageUrl !== failedUrl;

  return (
    <View style={[styles.media, { aspectRatio, backgroundColor: theme.surfaceElevated }]}>
      {showImage ? (
        <Image
          source={{ uri: item.imageUrl ?? undefined }}
          style={styles.image}
          contentFit="cover"
          cachePolicy={DISCOVERY_IMAGE_CACHE_POLICY}
          recyclingKey={item.id}
          transition={{ duration: 200, skipOnCacheHit: 'all' }}
          accessible={false}
          testID={`${testID}-image`}
          onError={() => setFailedUrl(item.imageUrl)}
        />
      ) : (
        <View style={styles.fallback} testID={`${testID}-image-fallback`}>
          <Icon name={SOURCE_ICONS[item.source]} size={placeholderIconSize} color="textMuted" />
        </View>
      )}
      {item.mediaType === 'video' && (
        <View style={[styles.videoMarker, { backgroundColor: theme.overlay }]} testID={`${testID}-video`}>
          <Icon name="play" size={16} color="text" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  media: {
    width: '100%',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  videoMarker: {
    position: 'absolute',
    left: Spacing.two,
    bottom: Spacing.two,
    padding: Spacing.two,
    borderRadius: Radius.full,
  },
});
