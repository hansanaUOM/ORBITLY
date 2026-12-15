import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { AuthErrorMessages, getAuthErrorMessage, useLoginMutation } from '@/features/auth/api/auth-api';
import { signedIn } from '@/features/auth/auth-slice';
import { FormErrorBanner } from '@/features/auth/components/form-error-banner';
import { hasErrors, validateLogin, type LoginErrors } from '@/features/auth/validation';
import { useAppDispatch } from '@/store/hooks';

/** DummyJSON's public demo account (shown as a hint only; never auto-filled or stored). */
export const DEMO_USERNAME = 'emilys';
export const DEMO_PASSWORD = 'emilyspass';

/**
 * Sign-in form. Credentials live only in this component's local state; the password is never
 * trimmed, persisted, put in Redux or navigation params, and is cleared after every sign-in attempt.
 *
 * Flow: validateLogin → login mutation (the API saves the session to SecureStore before it resolves)
 * → dispatch(signedIn(user)) → the root layout's auth guard switches to the app tabs.
 */
export type LoginFormProps = {
  /** Pre-fills the username (e.g. after registration). Never used for the password. */
  initialUsername?: string;
};

export function LoginForm({ initialUsername = '' }: LoginFormProps) {
  const dispatch = useAppDispatch();
  const [login, { isLoading }] = useLoginMutation();

  const [username, setUsername] = useState(initialUsername);
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<LoginErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const onChangeUsername = (value: string) => {
    setUsername(value);
    setFieldErrors(({ username: _cleared, ...rest }) => rest);
    setApiError(null);
  };

  const onChangePassword = (value: string) => {
    setPassword(value);
    setFieldErrors(({ password: _cleared, ...rest }) => rest);
    setApiError(null);
  };

  const onSubmit = async () => {
    if (isLoading) {
      return;
    }
    const errors = validateLogin({ username, password });
    setFieldErrors(errors);
    setApiError(null);
    if (hasErrors(errors)) {
      return;
    }

    try {
      // Username is trimmed (validation measured the trimmed value); the password is sent as typed.
      const user = await login({ username: username.trim(), password }).unwrap();
      dispatch(signedIn(user));
    } catch (error) {
      setApiError(getAuthErrorMessage(error, AuthErrorMessages.signInFailed));
    } finally {
      // Never keep the password around after an attempt, successful or not.
      setPassword('');
    }
  };

  // Fire-and-forget for press/submit handlers: the sign-in promise handles its own errors.
  const handleSubmit = () => {
    void onSubmit();
  };

  return (
    <View style={styles.form}>
      <Card style={styles.demo} testID="demo-credentials">
        <View style={styles.demoHeader}>
          <Icon name="info" size={18} color="accent" />
          <ThemedText type="label">Demo account</ThemedText>
        </View>
        <ThemedText type="caption" themeColor="textSecondary">
          {`Username: ${DEMO_USERNAME}   ·   Password: ${DEMO_PASSWORD}`}
        </ThemedText>
      </Card>

      <TextField
        label="Username"
        testID="login-username"
        value={username}
        onChangeText={onChangeUsername}
        error={fieldErrors.username}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
        textContentType="username"
        returnKeyType="next"
        editable={!isLoading}
      />
      <TextField
        label="Password"
        testID="login-password"
        value={password}
        onChangeText={onChangePassword}
        error={fieldErrors.password}
        secure
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={handleSubmit}
        editable={!isLoading}
      />

      {apiError ? <FormErrorBanner message={apiError} testID="login-error" /> : null}

      <Button label="Sign in" onPress={handleSubmit} loading={isLoading} testID="login-submit" />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.three,
    width: '100%',
  },
  demo: {
    gap: Spacing.one,
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
