import { USERNAME_MAX_LENGTH, USERNAME_MIN_LENGTH } from '@/features/auth/validation';

/**
 * Route params passed from Register back to Login after a (simulated) DummyJSON registration.
 * Only the username and a notice flag travel through navigation — never passwords.
 */
export const REGISTERED_NOTICE = 'registered';

export type RegistrationNoticeParams = {
  notice: typeof REGISTERED_NOTICE;
  username: string;
};

export type RegistrationNotice = {
  username: string;
};

/**
 * Validates untrusted route params (they can also arrive from a deep link). Returns the notice only
 * when `notice === 'registered'` and `username` is a single string of valid username length;
 * anything else (arrays, other values, missing or oversized usernames) yields `null`.
 */
export function parseRegistrationNotice(params: Record<string, unknown>): RegistrationNotice | null {
  const { notice, username } = params;
  if (notice !== REGISTERED_NOTICE || typeof username !== 'string') {
    return null;
  }
  const trimmed = username.trim();
  if (trimmed.length < USERNAME_MIN_LENGTH || trimmed.length > USERNAME_MAX_LENGTH) {
    return null;
  }
  return { username: trimmed };
}
