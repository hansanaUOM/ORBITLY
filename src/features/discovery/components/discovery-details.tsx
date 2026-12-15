import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Spacing } from '@/constants/theme';
import { getSourceLabel } from '@/features/discovery/components/discovery-card';
import { DiscoveryImage } from '@/features/discovery/components/discovery-image';
import type { DiscoveryItem } from '@/features/discovery/types';
import { FavouriteButton } from '@/features/favourites/components/favourite-button';
import { useTheme } from '@/hooks/use-theme';
import { isSafeExternalUrl, openExternalUrl } from '@/services/browser';
import { formatDate } from '@/utils/format-date';

export const OPEN_LINK_ERROR = "Couldn't open the page. Please try again.";

/** "Read full article" (news) or "Open on NASA" (APOD). */
export const getExternalActionLabel = (item: DiscoveryItem) =>
  item.source === 'news' ? 'Read full article' : 'Open on NASA';

/** Host shown in the action's screen-reader hint, e.g. `science.nasa.gov`. */
const hostOf = (url: string) => /^https:\/\/([^/?#:]+)/i.exec(url)?.[1] ?? 'the website';

export type DiscoveryDetailsProps = {
  /** An already resolved item (see `useDiscoveryItem`). */
  item: DiscoveryItem;
  testID?: string;
};

/**
 * Full content of a news article or APOD (T26): large image (placeholder when missing or broken;
 * a video's still frame with a play marker, never the video page), source, title, date, credit,
 * the complete summary/explanation, and the external link in the in-app browser.
 *
 * Rendered only for a resolved item (never in the loading/error/not-found states), inside a
 * scrollable `Screen`. The favourite toggle (T28) sits beside the title and acts on this exact item.
 */
export function DiscoveryDetails({ item, testID = 'discovery-details' }: DiscoveryDetailsProps) {
  const date = formatDate(item.publishedAt);
  const sourceLine = item.source === 'news' ? `${getSourceLabel(item)} · ${item.sourceName}` : getSourceLabel(item);
  const credit = item.credit ? (item.source === 'news' ? `By ${item.credit}` : `Credit: ${item.credit}`) : null;

  return (
    <View style={styles.container} testID={testID}>
      <Card padded={false}>
        <DiscoveryImage
          item={item}
          aspectRatio={item.source === 'apod' ? 4 / 3 : 16 / 9}
          placeholderIconSize={56}
          testID={testID}
        />
      </Card>

      {item.mediaType === 'video' && (
        <View style={styles.note} testID={`${testID}-video-note`}>
          <Icon name="video" size={20} color="textSecondary" />
          <ThemedText type="caption" themeColor="textSecondary" style={styles.noteText}>
            This picture of the day is a video. Open it on NASA to watch it.
          </ThemedText>
        </View>
      )}

      <View style={styles.heading}>
        <View style={styles.titleRow}>
          <View style={styles.titleText}>
            <ThemedText type="label" themeColor="accent">
              {sourceLine}
            </ThemedText>
            <ThemedText type="title" accessibilityRole="header" testID={`${testID}-title`}>
              {item.title}
            </ThemedText>
          </View>
          <FavouriteButton item={item} testID={`${testID}-favourite`} />
        </View>
        {date ? (
          <ThemedText type="caption" themeColor="textMuted">
            {date}
          </ThemedText>
        ) : null}
        {credit ? (
          <ThemedText type="caption" themeColor="textMuted">
            {credit}
          </ThemedText>
        ) : null}
      </View>

      {item.summary ? (
        <ThemedText testID={`${testID}-summary`}>{item.summary}</ThemedText>
      ) : (
        <ThemedText themeColor="textMuted">No summary is available for this item.</ThemedText>
      )}

      <ExternalLinkAction item={item} testID={testID} />
    </View>
  );
}

/** Opens `item.externalUrl` in the in-app browser; only safe HTTPS URLs get a button. */
function ExternalLinkAction({ item, testID }: { item: DiscoveryItem; testID: string }) {
  const theme = useTheme();
  const [isOpening, setIsOpening] = useState(false);
  const [failed, setFailed] = useState(false);
  const url = item.externalUrl;

  if (!isSafeExternalUrl(url)) {
    return (
      <ThemedText type="caption" themeColor="textMuted" testID={`${testID}-no-link`}>
        No web page is available for this item.
      </ThemedText>
    );
  }

  const open = async () => {
    setFailed(false);
    setIsOpening(true);
    try {
      const result = await openExternalUrl(url, { toolbarColor: theme.surface, controlsColor: theme.primary });
      setFailed(result !== 'opened');
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <View style={styles.action}>
      <Button
        label={getExternalActionLabel(item)}
        onPress={() => void open()}
        loading={isOpening}
        accessibilityHint={`Opens ${hostOf(url)} in the in-app browser`}
        testID={`${testID}-external`}
      />
      {failed ? (
        <ThemedText type="caption" themeColor="danger" accessibilityRole="alert" testID={`${testID}-link-error`}>
          {OPEN_LINK_ERROR}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
    paddingVertical: Spacing.four,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  noteText: {
    flex: 1,
  },
  heading: {
    gap: Spacing.two,
  },
  /** Title block and favourite toggle side by side; long titles wrap beside the button. */
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  titleText: {
    flex: 1,
    gap: Spacing.two,
  },
  action: {
    gap: Spacing.two,
  },
});
