import { useLocalSearchParams } from 'expo-router';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';

// Placeholder (T09 navigation skeleton). Receives only the item ID; the details view is built in T26.
export default function DiscoveryDetailsScreen() {
  const { id } = useLocalSearchParams<'/discovery/[id]'>();

  return (
    // The stack header handles the top inset.
    <Screen scrollable edges={['left', 'right', 'bottom']} contentStyle={styles.content}>
      <ThemedText type="heading" accessibilityRole="header">
        Discovery details
      </ThemedText>
      <ThemedText themeColor="textSecondary">{`Item ID: ${id}`}</ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingVertical: Spacing.four,
    gap: Spacing.two,
  },
});
