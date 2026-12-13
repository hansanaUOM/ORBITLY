import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';

// Placeholder (T09 navigation skeleton). The sign-in form is built in T13.
export default function LoginScreen() {
  return (
    <Screen scrollable contentStyle={styles.content}>
      <Icon name="star" size={32} color="accent" />
      <ThemedText type="display" style={styles.centered}>
        Orbitly
      </ThemedText>
      <ThemedText themeColor="textSecondary" style={styles.centered}>
        Explore Beyond the Ordinary.
      </ThemedText>
      <ThemedText type="heading" accessibilityRole="header" style={styles.heading}>
        Sign in
      </ThemedText>
      <ThemedText themeColor="textMuted" style={styles.centered}>
        The sign-in form is coming soon.
      </ThemedText>
      <Button label="Create an account" variant="ghost" onPress={() => router.push('/register')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  heading: {
    marginTop: Spacing.four,
  },
  centered: {
    textAlign: 'center',
  },
});
