import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { restoreSession } from '@/features/auth/session-restore';
import type { AuthStatus, AuthUser } from '@/features/auth/types';
import type { RootState } from '@/store';

export type AuthState = {
  status: AuthStatus;
  user: AuthUser | null;
};

// The app starts by checking SecureStore for a saved session (T15).
const initialState: AuthState = {
  status: 'restoring',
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
  extraReducers: (builder) => {
    builder
      .addCase(restoreSession.pending, (state) => {
        state.status = 'restoring';
        state.user = null;
      })
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.status = action.payload ? 'signedIn' : 'signedOut';
        state.user = action.payload;
      })
      .addCase(restoreSession.rejected, (state) => {
        // Storage unavailable: NOT the same as "no session" — the session may still exist.
        state.status = 'restoreFailed';
        state.user = null;
      });
  },
});

export const { signedIn, signedOut } = authSlice.actions;
export const authReducer = authSlice.reducer;

export const selectAuthStatus = (state: RootState) => state.auth.status;
export const selectIsSignedIn = (state: RootState) => state.auth.status === 'signedIn';
export const selectCurrentUser = (state: RootState) => state.auth.user;
