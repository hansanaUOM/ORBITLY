import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { FormInfoBanner } from '@/features/auth/components/form-error-banner';
import { LoginForm } from '@/features/auth/components/login-form';
import { parseRegistrationNotice } from '@/features/auth/registration-notice';

/** Matches the 288 px source at @3x. */
const BrandMarkSize = 96;

export default function LoginScreen() {
  // Untrusted params (may come from Register or a deep link): validated before use.
  const params = useLocalSearchParams();
  const registration = parseRegistrationNotice(params);

  const openRegister = () => {
    // Clear the notice first so it can't reappear when the user comes back without registering.
    router.setParams({ notice: undefined, username: undefined });
    router.push('/register');
  };

  return (
    <Screen scrollable avoidKeyboard contentStyle={styles.content}>
      <View style={styles.brand}>
        {/* Decorative: the app name below is the accessible label. */}
        <Image
          source={require('@/assets/images/brand-mark.png')}
          style={styles.mark}
          contentFit="contain"
          accessible={false}
          testID="login-brand-mark"
        />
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

      {registration ? (
        <FormInfoBanner
          testID="registration-notice"
          title="Registration request sent"
          message={`DummyJSON only simulates registration, so the account "${registration.username}" was not saved and can't be used to sign in. Please sign in with the demo account below.`}
        />
      ) : null}

      {/* Re-keyed per registration so a new pre-filled username resets the form state. */}
      <LoginForm key={registration?.username ?? 'login'} initialUsername={registration?.username} />

      <View style={styles.register}>
        <ThemedText themeColor="textSecondary">New to Orbitly?</ThemedText>
        <Button label="Create an account" variant="ghost" onPress={openRegister} />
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
  mark: {
    width: BrandMarkSize,
    height: BrandMarkSize,
  },
  register: {
    alignItems: 'center',
  },
  centered: {
    textAlign: 'center',
  },
});
