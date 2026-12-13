import { createAsyncThunk } from '@reduxjs/toolkit';

import { signedOut } from '@/features/auth/auth-slice';
import { clearSession } from '@/features/auth/session-storage';
import { baseApi } from '@/services/api/base-api';
import type { RootState } from '@/store';

/** Safe reason a logout failed (no storage details); the UI maps it to a friendly message. */
export type LogoutFailure = 'sessionNotCleared';

// One device-wide SecureStore entry: a second logout while one is running is skipped.
let logoutInProgress = false;

/**
 * Signs the user out (T16), in this order:
 * 1. Delete the saved session from SecureStore (`clearSession`).
 * 2. Only if that succeeded: `signedOut()` (clears the user from Redux; the route guard then shows
 *    Login) and reset the RTK Query cache so no signed-in data survives.
 *
 * If SecureStore can't delete the session, nothing else happens: the user stays signed in (the
 * session still exists and would be restored on the next launch) and the thunk rejects with
 * `'sessionNotCleared'` so the UI can offer a retry.
 *
 * Skipped (condition) unless signed in, and while another logout is running.
 */
export const logOut = createAsyncThunk<void, void, { state: RootState; rejectValue: LogoutFailure }>(
  'auth/logOut',
  async (_arg, { dispatch, rejectWithValue }) => {
    logoutInProgress = true;
    try {
      await clearSession();
    } catch {
      // SecureStorageError: never surfaced (it names the storage key and the native cause).
      return rejectWithValue('sessionNotCleared');
    } finally {
      logoutInProgress = false;
    }
    dispatch(signedOut());
    dispatch(baseApi.util.resetApiState());
  },
  {
    condition: (_arg, { getState }) => !logoutInProgress && getState().auth.status === 'signedIn',
  }
);
