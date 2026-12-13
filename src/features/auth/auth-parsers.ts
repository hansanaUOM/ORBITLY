import type { AuthUser, Session } from '@/features/auth/types';

/*
 * Runtime validation for untrusted auth data (DummyJSON responses, stored sessions). Each parser
 * returns a freshly built object containing only the known fields — extra properties such as
 * `password` (echoed by /users/add and returned by /auth/me) or `gender` are always dropped —
 * or `null` if anything required is missing or has the wrong type. Never cast instead.
 */

export const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * `id` must be an integer and `username` non-empty; the other profile fields must be strings
 * (they may be empty — DummyJSON's simulated registration returns `image: ""`).
 */
export function parseAuthUser(value: unknown): AuthUser | null {
  if (!isRecord(value)) {
    return null;
  }
  const { id, username, firstName, lastName, email, image } = value;
  if (
    typeof id !== 'number' ||
    !Number.isInteger(id) ||
    !isNonEmptyString(username) ||
    typeof firstName !== 'string' ||
    typeof lastName !== 'string' ||
    typeof email !== 'string' ||
    typeof image !== 'string'
  ) {
    return null;
  }
  return { id, username, firstName, lastName, email, image };
}

/**
 * Accepts both a stored session (`{ accessToken, refreshToken, user }`) via `user`, or a flat
 * DummyJSON login response (profile fields next to the tokens) via `flat: true`.
 */
export function parseSession(value: unknown, options: { flat?: boolean } = {}): Session | null {
  if (!isRecord(value)) {
    return null;
  }
  const { accessToken, refreshToken } = value;
  const user = parseAuthUser(options.flat ? value : value.user);
  if (!isNonEmptyString(accessToken) || !isNonEmptyString(refreshToken) || !user) {
    return null;
  }
  return { accessToken, refreshToken, user };
}
