/**
 * `restoring`: the stored session is being read at launch (used from T15).
 * `signedOut` / `signedIn`: drive the route guards in `src/app/_layout.tsx`.
 */
export type AuthStatus = 'restoring' | 'signedOut' | 'signedIn';

/**
 * The signed-in user's non-secret profile (DummyJSON user fields). Tokens are never part of this
 * type and never live in Redux; they are kept in SecureStore only (CLAUDE.md §3.8, §5).
 */
export type AuthUser = {
  id: number;
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  image: string;
};

/**
 * The persisted authentication session. Stored **only** in SecureStore (Keychain / Keystore) by
 * `session-storage.ts`; Redux receives just `user`. Never contains a password.
 */
export type Session = {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
};
