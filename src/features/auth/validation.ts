/**
 * Pure validation for the Login and Registration forms: no React, Redux, network, storage or
 * logging. Each function returns a per-field error map; an empty object means the form is valid.
 *
 * Passwords are credentials and are never trimmed or otherwise changed: length and confirmation
 * checks use the exact value. A whitespace-only password is still treated as "not entered".
 */

export type LoginValues = {
  username: string;
  password: string;
};

export type RegistrationValues = {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
};

/** One message per invalid field, keyed by the form field name (matches the `TextField` it belongs to). */
export type FieldErrors<Values> = Partial<Record<keyof Values, string>>;
export type LoginErrors = FieldErrors<LoginValues>;
export type RegistrationErrors = FieldErrors<RegistrationValues>;

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 30;
export const PASSWORD_MIN_LENGTH = 8;

/** Shared messages so the same rule reads the same on both forms. Never include field values. */
export const ValidationMessages = {
  firstNameRequired: 'First name is required.',
  lastNameRequired: 'Last name is required.',
  usernameRequired: 'Username is required.',
  usernameLength: `Username must be between ${USERNAME_MIN_LENGTH} and ${USERNAME_MAX_LENGTH} characters.`,
  emailRequired: 'Email is required.',
  emailInvalid: 'Enter a valid email address.',
  passwordRequired: 'Password is required.',
  passwordTooShort: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
  confirmPasswordRequired: 'Please confirm your password.',
  passwordsDoNotMatch: 'Passwords do not match.',
} as const;

// Deliberately simple: something@something.tld with no spaces. The server is the final authority.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isBlank = (value: string) => value.trim().length === 0;

function usernameError(username: string): string | undefined {
  const trimmed = username.trim();
  if (trimmed.length === 0) {
    return ValidationMessages.usernameRequired;
  }
  if (trimmed.length < USERNAME_MIN_LENGTH || trimmed.length > USERNAME_MAX_LENGTH) {
    return ValidationMessages.usernameLength;
  }
  return undefined;
}

/**
 * Login only requires a non-empty password: it must accept any existing account's password, so the
 * registration minimum length is not applied here.
 */
export function validateLogin(values: LoginValues): LoginErrors {
  const errors: LoginErrors = {};

  const username = usernameError(values.username);
  if (username) {
    errors.username = username;
  }
  if (isBlank(values.password)) {
    errors.password = ValidationMessages.passwordRequired;
  }

  return errors;
}

export function validateRegistration(values: RegistrationValues): RegistrationErrors {
  const errors: RegistrationErrors = {};

  if (isBlank(values.firstName)) {
    errors.firstName = ValidationMessages.firstNameRequired;
  }
  if (isBlank(values.lastName)) {
    errors.lastName = ValidationMessages.lastNameRequired;
  }

  const username = usernameError(values.username);
  if (username) {
    errors.username = username;
  }

  const email = values.email.trim();
  if (email.length === 0) {
    errors.email = ValidationMessages.emailRequired;
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = ValidationMessages.emailInvalid;
  }

  if (isBlank(values.password)) {
    errors.password = ValidationMessages.passwordRequired;
  } else if (values.password.length < PASSWORD_MIN_LENGTH) {
    errors.password = ValidationMessages.passwordTooShort;
  }

  if (isBlank(values.confirmPassword)) {
    errors.confirmPassword = ValidationMessages.confirmPasswordRequired;
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = ValidationMessages.passwordsDoNotMatch;
  }

  return errors;
}

/** True when an error map contains at least one message (convenience for form submit handlers). */
export function hasErrors<Values>(errors: FieldErrors<Values>): boolean {
  return Object.values(errors).some((message) => typeof message === 'string' && message.length > 0);
}
