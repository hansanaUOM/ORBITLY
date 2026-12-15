import { combineReducers, configureStore, createListenerMiddleware } from '@reduxjs/toolkit';

import { authReducer } from '@/features/auth/auth-slice';
import { startFavouritesPersistence, type FavouritesStartListening } from '@/features/favourites/favourites-persistence';
import { favouritesReducer } from '@/features/favourites/favourites-slice';
import { connectivityReducer } from '@/features/offline/connectivity-slice';
import { startFeedCacheHydration } from '@/features/offline/feed-cache-hydration';
import { startFeedCachePersistence, type FeedCacheStartListening } from '@/features/offline/feed-cache-persistence';
import { startReconnectRefresh, type ReconnectRefreshStartListening } from '@/features/offline/reconnect-refresh';
import { feedCacheReducer } from '@/features/offline/feed-cache-slice';
import { baseApi } from '@/services/api/base-api';
import { storeInitialised } from '@/store/actions';
import { redactSensitiveActionArgs } from '@/store/devtools';

const rootReducer = combineReducers({
  [baseApi.reducerPath]: baseApi.reducer,
  auth: authReducer,
  favourites: favouritesReducer,
  connectivity: connectivityReducer,
  feedCache: feedCacheReducer,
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
  // One listener middleware per store (side effects such as persistence; each store, e.g. in a
  // test, gets its own listeners and storage queue).
  const listenerMiddleware = createListenerMiddleware();
  startFavouritesPersistence(listenerMiddleware.startListening as FavouritesStartListening);
  startFeedCachePersistence(listenerMiddleware.startListening as FeedCacheStartListening);
  startFeedCacheHydration(listenerMiddleware.startListening as FeedCacheStartListening);
  startReconnectRefresh(listenerMiddleware.startListening as ReconnectRefreshStartListening);

  const store = configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        // Development-only invariant checks warn when a check takes longer than `warnAfter` ms
        // (default 32). On a busy machine (parallel Jest) or slower phones in Expo Go that produced
        // spurious console warnings; the checks themselves still run. No effect in production.
        serializableCheck: { warnAfter: DEV_CHECK_WARN_AFTER_MS },
        immutableCheck: { warnAfter: DEV_CHECK_WARN_AFTER_MS },
      })
        // Listener middleware goes first (RTK recommendation), so listeners see every action.
        .prepend(listenerMiddleware.middleware)
        .concat(baseApi.middleware),
    // Only takes effect if a Redux DevTools extension is attached (none is installed in Orbitly).
    // Redacts passwords/tokens carried in auth mutation actions; see `devtools.ts`.
    devTools: { actionSanitizer: redactSensitiveActionArgs },
  });
  // Listeners react to actions, so a store created with a signed-in user (tests) needs one action
  // to load that user's favourites. A no-op for every reducer.
  store.dispatch(storeInitialised());
  return store;
}

export type AppStore = ReturnType<typeof setupStore>;
export type AppDispatch = AppStore['dispatch'];

/** The app-wide store, provided at the root layout. */
export const store = setupStore();
