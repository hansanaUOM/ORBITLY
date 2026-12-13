import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';

/**
 * Hides the native splash screen exactly once, the first time `ready` becomes true.
 * (`SplashScreen.preventAutoHideAsync()` is called at module scope in the root layout, per the
 * Expo SDK 58 docs.) Returns whether the splash has been hidden, so callers can render their own
 * loading UI for later work (e.g. a retry) instead of a blank screen.
 */
export function useHideSplashScreen(ready: boolean): boolean {
  const hidden = useRef(false);
  const [isHidden, setIsHidden] = useState(false);

  useEffect(() => {
    if (!ready || hidden.current) {
      return;
    }
    hidden.current = true;
    try {
      SplashScreen.hide();
    } catch {
      // Already hidden or unavailable: nothing to do — never block the app on the splash screen.
    }
    setIsHidden(true);
  }, [ready]);

  return isHidden;
}
