import { createAction } from '@reduxjs/toolkit';

/**
 * Dispatched once by `setupStore` right after a store is created (a no-op for every reducer), so
 * listeners can react to preloaded state and run one-time startup work such as feed-cache
 * hydration (T33). Its own module so listeners can import it without an import cycle via the store.
 */
export const storeInitialised = createAction('store/initialised');
