import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { ApodHighlight } from '@/features/discovery/components/apod-highlight';
import { NewsFeed } from '@/features/discovery/components/news-feed';
import type { DiscoveryItem } from '@/features/discovery/types';
import { Greeting } from '@/features/profile/components/greeting';

/** Opens Details with the item's canonical discovery ID only (e.g. `news-41423`, `apod-2026-12-13`). */
function openDetails(item: DiscoveryItem) {
  router.push({ pathname: '/discovery/[id]', params: { id: item.id } });
}

/**
 * Home (T24–T25): greeting, the featured APOD and the Spaceflight News feed.
 *
 * Everything above the news cards is the feed's list header, so the whole screen scrolls as one.
 * APOD and news are independent queries: each shows its own loading/error/Retry, and NewsFeed keeps
 * this header visible while the news is loading or has failed (decision D6).
 */
export default function HomeScreen() {
  return (
    // No header on this tab, so pad the top inset; the tab bar handles the bottom one.
    <Screen edges={['top', 'left', 'right']}>
      <NewsFeed
        onPressItem={openDetails}
        ListHeaderComponent={
          <View style={styles.header}>
            <Greeting />
            <ApodHighlight onPressItem={openDetails} />
            <View style={styles.newsHeading}>
              <ThemedText type="heading" accessibilityRole="header">
                Space news
              </ThemedText>
              <ThemedText themeColor="textSecondary">The latest from spaceflight news sites.</ThemedText>
            </View>
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.four,
    paddingBottom: Spacing.three,
  },
  newsHeading: {
    gap: Spacing.one,
  },
});
