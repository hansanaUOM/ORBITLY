import { combineReducers, configureStore } from '@reduxjs/toolkit';

import { authReducer } from '@/features/auth/auth-slice';
import { baseApi } from '@/services/api/base-api';
import { redactSensitiveActionArgs } from '@/store/devtools';

// Feature slices (favourites, connectivity, feed cache) are added here in later tasks.
const rootReducer = combineReducers({
  [baseApi.reducerPath]: baseApi.reducer,
  auth: authReducer,
});

/** Warning threshold for RTK's development-only serializable/immutable checks. */
const DEV_CHECK_WARN_AFTER_MS = 128;

export type RootState = ReturnType<typeof rootReducer>;
export type PreloadedState = Partial<RootState>;

/**
 * Creates a new store. The app uses the single `store` below; tests call `setupStore()` to get an
 * isolated store (optionally with preloaded state) per test.
 */
export function setupStore(preloadedState?: PreloadedState) {
  return configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        // Development-only invariant checks warn when a check takes longer than `warnAfter` ms
        // (default 32). On a busy machine (parallel Jest) or slower phones in Expo Go that produced
        // spurious console warnings; the checks themselves still run. No effect in production.
        serializableCheck: { warnAfter: DEV_CHECK_WARN_AFTER_MS },
        immutableCheck: { warnAfter: DEV_CHECK_WARN_AFTER_MS },
      }).concat(baseApi.middleware),
    // Only takes effect if a Redux DevTools extension is attached (none is installed in Orbitly).
    // Redacts passwords/tokens carried in auth mutation actions; see `devtools.ts`.
    devTools: { actionSanitizer: redactSensitiveActionArgs },
  });
}

export type AppStore = ReturnType<typeof setupStore>;
export type AppDispatch = AppStore['dispatch'];

/** The app-wide store, provided at the root layout. */
export const store = setupStore();
