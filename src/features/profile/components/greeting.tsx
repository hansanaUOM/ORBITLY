import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { selectCurrentUser } from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { useAppSelector } from '@/store/hooks';

/**
 * "Hello, Emily" from the signed-in user's first name; just "Hello" when it is missing or blank,
 * so the screen never shows "Hello, undefined" or a dangling comma.
 */
export function getGreeting(user: AuthUser | null): string {
  const firstName = typeof user?.firstName === 'string' ? user.firstName.trim() : '';
  return firstName ? `Hello, ${firstName}` : 'Hello';
}

/**
 * Home greeting (T25). Reads the profile already in Redux (restored offline from SecureStore at
 * launch), so it needs no request and shows only the first name.
 */
export function Greeting() {
  const user = useAppSelector(selectCurrentUser);

  return (
    <View style={styles.container}>
      <ThemedText type="title" accessibilityRole="header">
        {getGreeting(user)}
      </ThemedText>
      <ThemedText themeColor="textSecondary">Explore Beyond the Ordinary.</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one,
  },
});
