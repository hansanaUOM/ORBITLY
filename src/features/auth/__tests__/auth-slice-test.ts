import {
  authReducer,
  selectAuthStatus,
  selectCurrentUser,
  selectIsSignedIn,
  signedIn,
  signedOut,
  type AuthState,
} from '@/features/auth/auth-slice';
import type { AuthUser } from '@/features/auth/types';
import { setupStore } from '@/store';

// Shape of the DummyJSON demo user (emilys) — profile fields only, no tokens.
const user: AuthUser = {
  id: 1,
  username: 'emilys',
  firstName: 'Emily',
  lastName: 'Johnson',
  email: 'emily.johnson@x.dummyjson.com',
  image: 'https://dummyjson.com/icon/emilys/128',
};

describe('auth slice', () => {
  it('starts in the restoring state with no user (the saved session is checked at launch, T15)', () => {
    const state = authReducer(undefined, { type: 'unknown' });

    expect(state).toEqual<AuthState>({ status: 'restoring', user: null });
  });

  it('signedIn stores the user profile and marks the session as signed in', () => {
    const state = authReducer(undefined, signedIn(user));

    expect(state).toEqual<AuthState>({ status: 'signedIn', user });
  });

  it('signedOut clears the user', () => {
    const state = authReducer({ status: 'signedIn', user }, signedOut());

    expect(state).toEqual<AuthState>({ status: 'signedOut', user: null });
  });

  it('never stores tokens or passwords: the user state contains only profile fields', () => {
    const state = authReducer(undefined, signedIn(user));

    expect(Object.keys(state.user ?? {}).sort()).toEqual(
      ['email', 'firstName', 'id', 'image', 'lastName', 'username'].sort()
    );
  });

  it('selectors read the auth state from the root store', () => {
    const store = setupStore();
    expect(selectIsSignedIn(store.getState())).toBe(false);
    expect(selectAuthStatus(store.getState())).toBe('restoring');
    expect(selectCurrentUser(store.getState())).toBeNull();

    store.dispatch(signedIn(user));
    expect(selectIsSignedIn(store.getState())).toBe(true);
    expect(selectAuthStatus(store.getState())).toBe('signedIn');
    expect(selectCurrentUser(store.getState())).toEqual(user);
  });
});
