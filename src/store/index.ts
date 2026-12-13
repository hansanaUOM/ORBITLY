import { combineReducers, configureStore } from '@reduxjs/toolkit';

import { baseApi } from '@/services/api/base-api';

// Feature slices (auth, favourites, connectivity, feed cache) are added here in later tasks.
const rootReducer = combineReducers({
  [baseApi.reducerPath]: baseApi.reducer,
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
  });
}

export type AppStore = ReturnType<typeof setupStore>;
export type AppDispatch = AppStore['dispatch'];

/** The app-wide store, provided at the root layout. */
export const store = setupStore();
