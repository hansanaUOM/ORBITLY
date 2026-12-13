import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/text-field';
import { Spacing } from '@/constants/theme';
import { AuthErrorMessages, getAuthErrorMessage, useRegisterUserMutation } from '@/features/auth/api/auth-api';
import { FormErrorBanner } from '@/features/auth/components/form-error-banner';
import {
  hasErrors,
  validateRegistration,
  type RegistrationErrors,
  type RegistrationValues,
} from '@/features/auth/validation';

export type RegisterFormProps = {
  /**
   * Called after DummyJSON accepted the (simulated) registration, with the username only. The
   * screen decides where to go next; the form never signs the user in or saves a session.
   */
  onRegistered: (username: string) => void;
};

const EMPTY_VALUES: RegistrationValues = {
  firstName: '',
  lastName: '',
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
};

/**
 * Registration form. Values live only in local state; passwords are never trimmed, persisted, put
 * in Redux or navigation params, and are cleared after every submission attempt.
 *
 * DummyJSON registration is SIMULATED (`POST /users/add` returns a user but saves nothing), so a
 * successful submit does not create a usable account and does not sign the user in.
 */
export function RegisterForm({ onRegistered }: RegisterFormProps) {
  const [registerUser, { isLoading }] = useRegisterUserMutation();
  const [values, setValues] = useState<RegistrationValues>(EMPTY_VALUES);
  const [fieldErrors, setFieldErrors] = useState<RegistrationErrors>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const setField = (field: keyof RegistrationValues) => (text: string) => {
    setValues((current) => ({ ...current, [field]: text }));
    setFieldErrors(({ [field]: _cleared, ...rest }) => rest);
    setApiError(null);
  };

  const onSubmit = async () => {
    if (isLoading) {
      return;
    }
    const errors = validateRegistration(values);
    setFieldErrors(errors);
    setApiError(null);
    if (hasErrors(errors)) {
      return;
    }

    const username = values.username.trim();
    try {
      // Names, username and email are trimmed (as validated); the password is sent as typed.
      await registerUser({
        firstName: values.firstName.trim(),
        lastName: values.lastName.trim(),
        username,
        email: values.email.trim(),
        password: values.password,
      }).unwrap();
      onRegistered(username);
    } catch (error) {
      setApiError(getAuthErrorMessage(error, AuthErrorMessages.registrationRejected));
    } finally {
      // Never keep passwords around after an attempt, successful or not.
      setValues((current) => ({ ...current, password: '', confirmPassword: '' }));
    }
  };

  // Fire-and-forget for press/submit handlers: the promise handles its own errors.
  const handleSubmit = () => {
    void onSubmit();
  };

  return (
    <View style={styles.form}>
      <TextField
        label="First name"
        value={values.firstName}
        onChangeText={setField('firstName')}
        error={fieldErrors.firstName}
        autoComplete="given-name"
        textContentType="givenName"
        editable={!isLoading}
      />
      <TextField
        label="Last name"
        value={values.lastName}
        onChangeText={setField('lastName')}
        error={fieldErrors.lastName}
        autoComplete="family-name"
        textContentType="familyName"
        editable={!isLoading}
      />
      <TextField
        label="Username"
        value={values.username}
        onChangeText={setField('username')}
        error={fieldErrors.username}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username-new"
        textContentType="username"
        editable={!isLoading}
      />
      <TextField
        label="Email"
        value={values.email}
        onChangeText={setField('email')}
        error={fieldErrors.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        editable={!isLoading}
      />
      <TextField
        label="Password"
        value={values.password}
        onChangeText={setField('password')}
        error={fieldErrors.password}
        secure
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        editable={!isLoading}
      />
      <TextField
        label="Confirm password"
        value={values.confirmPassword}
        onChangeText={setField('confirmPassword')}
        error={fieldErrors.confirmPassword}
        secure
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={handleSubmit}
        editable={!isLoading}
      />

      {apiError ? <FormErrorBanner message={apiError} testID="register-error" /> : null}

      <Button label="Create account" onPress={handleSubmit} loading={isLoading} testID="register-submit" />
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: Spacing.three,
    width: '100%',
  },
});
