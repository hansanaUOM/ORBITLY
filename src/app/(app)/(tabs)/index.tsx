import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { NewsFeed } from '@/features/discovery/components/news-feed';
import type { DiscoveryItem } from '@/features/discovery/types';

/** Opens Details with the item's canonical discovery ID only (e.g. `news-41423`), never the object. */
function openDetails(item: DiscoveryItem) {
  router.push({ pathname: '/discovery/[id]', params: { id: item.id } });
}

// Home (T24): the Spaceflight News feed. The APOD section and greeting are added in T25.
export default function HomeScreen() {
  return (
    // No header on this tab, so pad the top inset; the tab bar handles the bottom one.
    <Screen edges={['top', 'left', 'right']}>
      <NewsFeed
        onPressItem={openDetails}
        ListHeaderComponent={
          <View style={styles.header}>
            <ThemedText type="title" accessibilityRole="header">
              Space news
            </ThemedText>
            <ThemedText themeColor="textSecondary">The latest from spaceflight news sites.</ThemedText>
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: Spacing.one,
    paddingBottom: Spacing.three,
  },
});
