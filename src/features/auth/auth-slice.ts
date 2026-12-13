import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import type { AuthStatus, AuthUser } from '@/features/auth/types';
import type { RootState } from '@/store';

export type AuthState = {
  status: AuthStatus;
  user: AuthUser | null;
};

// `signedOut` until session restoration exists (T15 starts the app in `restoring`).
const initialState: AuthState = {
  status: 'signedOut',
  user: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    signedIn(state, action: PayloadAction<AuthUser>) {
      state.status = 'signedIn';
      state.user = action.payload;
    },
    signedOut(state) {
      state.status = 'signedOut';
      state.user = null;
    },
  },
});

export const { signedIn, signedOut } = authSlice.actions;
export const authReducer = authSlice.reducer;

export const selectAuthStatus = (state: RootState) => state.auth.status;
export const selectIsSignedIn = (state: RootState) => state.auth.status === 'signedIn';
export const selectCurrentUser = (state: RootState) => state.auth.user;
