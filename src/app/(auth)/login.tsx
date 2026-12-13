import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { LoginForm } from '@/features/auth/components/login-form';

export default function LoginScreen() {
  return (
    <Screen scrollable avoidKeyboard contentStyle={styles.content}>
      <View style={styles.brand}>
        <Icon name="star" size={32} color="accent" />
        <ThemedText type="display" style={styles.centered}>
          Orbitly
        </ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.centered}>
          Explore Beyond the Ordinary.
        </ThemedText>
      </View>

      <ThemedText type="heading" accessibilityRole="header">
        Sign in
      </ThemedText>

      <LoginForm />

      <View style={styles.register}>
        <ThemedText themeColor="textSecondary">New to Orbitly?</ThemedText>
        <Button label="Create an account" variant="ghost" onPress={() => router.push('/register')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    justifyContent: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
  },
  brand: {
    alignItems: 'center',
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  register: {
    alignItems: 'center',
  },
  centered: {
    textAlign: 'center',
  },
});
