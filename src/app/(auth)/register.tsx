import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Spacing } from '@/constants/theme';
import { RegisterForm } from '@/features/auth/components/register-form';
import { REGISTERED_NOTICE, type RegistrationNoticeParams } from '@/features/auth/registration-notice';

const backToLogin = () => (router.canGoBack() ? router.back() : router.replace('/login'));

export default function RegisterScreen() {
  // Return to the existing Login screen (Register is pushed on top of it) with only the username and
  // a notice flag — never passwords. `dismissTo` replaces Register if Login isn't in the history.
  const onRegistered = (username: string) => {
    const params: RegistrationNoticeParams = { notice: REGISTERED_NOTICE, username };
    router.dismissTo({ pathname: '/login', params });
  };

  return (
    <Screen scrollable avoidKeyboard contentStyle={styles.content}>
      <View style={styles.header}>
        <ThemedText type="title" accessibilityRole="header">
          Create account
        </ThemedText>
        <ThemedText themeColor="textSecondary">
          Orbitly uses the DummyJSON demo service. Registration is simulated: your details are sent,
          but DummyJSON doesn&apos;t save new accounts.
        </ThemedText>
      </View>

      <RegisterForm onRegistered={onRegistered} />

      <View style={styles.footer}>
        <ThemedText themeColor="textSecondary">Already have an account?</ThemedText>
        <Button label="Back to sign in" variant="ghost" onPress={backToLogin} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: Spacing.three,
    paddingVertical: Spacing.four,
  },
  header: {
    gap: Spacing.two,
  },
  footer: {
    alignItems: 'center',
  },
});
