import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';

// Placeholder (T09 navigation skeleton). The registration form is built in T14.
export default function RegisterScreen() {
  return (
    <Screen scrollable contentStyle={styles.content}>
      <ThemedText type="title" accessibilityRole="header" style={styles.centered}>
        Create account
      </ThemedText>
      <ThemedText themeColor="textMuted" style={styles.centered}>
        The registration form is coming soon.
      </ThemedText>
      <Button
        label="Back to sign in"
        variant="ghost"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/login'))}
      />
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
