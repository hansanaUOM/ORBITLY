import { useRef, useState } from 'react';

import { logOut } from '@/features/auth/logout';
import { useAppDispatch } from '@/store/hooks';

export const LOGOUT_ERROR_MESSAGE =
  "Couldn't sign you out: your saved sign-in couldn't be removed from this device's secure storage, so you're still signed in. Please try again.";

/**
 * Logout for UI components: exposes a pending flag (for the button's loading state) and a friendly
 * error after a failed attempt. Presses while a logout is running are ignored. On success no
 * navigation is needed — the root layout's route guard switches to Login.
 */
export function useLogout() {
  const dispatch = useAppDispatch();
  const running = useRef(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function logout() {
    if (running.current) {
      return;
    }
    running.current = true;
    setIsLoggingOut(true);
    setError(null);

    const result = await dispatch(logOut());
    // `meta.condition` = skipped because a logout was already running (not a failure).
    if (logOut.rejected.match(result) && !result.meta.condition) {
      setError(LOGOUT_ERROR_MESSAGE);
    }

    running.current = false;
    setIsLoggingOut(false);
  }

  return { logout, isLoggingOut, error };
}
