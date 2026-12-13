import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';

// Placeholder Home (moved from the T03 root screen). The discovery feed is built in T24–T25.
export default function HomeScreen() {
  return (
    // No header on this tab, so pad the top inset; the tab bar handles the bottom one.
    <Screen edges={['top', 'left', 'right']} contentStyle={styles.content}>
      <Icon name="star" size={32} color="accent" />
      <ThemedText type="display" style={styles.centered}>
        Orbitly
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.centered}>
        Explore Beyond the Ordinary.
      </ThemedText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  centered: {
    textAlign: 'center',
  },
});
