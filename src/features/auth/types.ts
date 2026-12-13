/**
 * - `restoring`: the saved session hasn't been checked yet (initial state at launch, and during a
 *   retry). The root layout renders no routes while restoring.
 * - `signedIn` / `signedOut`: drive the route guards in `src/app/_layout.tsx`.
 * - `restoreFailed`: SecureStore could not be read at launch. This is NOT "signed out" — a session
 *   may still exist — so the root layout shows a retry screen instead of Login.
 */
export type AuthStatus = 'restoring' | 'signedOut' | 'signedIn' | 'restoreFailed';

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
