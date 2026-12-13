import { combineReducers, configureStore } from '@reduxjs/toolkit';

import { authReducer } from '@/features/auth/auth-slice';
import { baseApi } from '@/services/api/base-api';
import { redactSensitiveActionArgs } from '@/store/devtools';

// Feature slices (favourites, connectivity, feed cache) are added here in later tasks.
const rootReducer = combineReducers({
  [baseApi.reducerPath]: baseApi.reducer,
  auth: authReducer,
});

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
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
    // Only takes effect if a Redux DevTools extension is attached (none is installed in Orbitly).
    // Redacts passwords/tokens carried in auth mutation actions; see `devtools.ts`.
    devTools: { actionSanitizer: redactSensitiveActionArgs },
  });
}

export type AppStore = ReturnType<typeof setupStore>;
export type AppDispatch = AppStore['dispatch'];

/** The app-wide store, provided at the root layout. */
export const store = setupStore();
