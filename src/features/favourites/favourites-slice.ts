import { createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { parseDiscoveryId } from '@/features/discovery/discovery-id';
import type { DiscoveryItem } from '@/features/discovery/types';
import type { FavouriteEntry } from '@/features/favourites/types';
import type { RootState } from '@/store';

/*
 * Favourites (T27): the signed-in user's saved `DiscoveryItem` snapshots, keyed by the canonical
 * discovery ID. Only one user's favourites are in memory at a time; each user's list is persisted
 * separately (`favourites-persistence.ts`) and kept on logout (D9).
 *
 * Lifecycle (driven by the persistence listener, never by screens):
 *   signed out ──sign-in/restore──▶ hydrating (userId set, hydrated false) ──read──▶ hydrated
 *   any ──sign-out──▶ reset (memory only; the stored list stays)
 *
 * Changes are ignored until `hydrated`: otherwise the stored list, once read, would silently replace
 * them (or they would replace it). UI disables the favourite control until then (T28).
 */

export type FavouritesState = {
  /** Owner of the favourites in memory (DummyJSON user ID); `null` when signed out. */
  userId: number | null;
  /** True once the owner's stored favourites were read (or found missing/unreadable). */
  hydrated: boolean;
  /**
   * False when the stored list couldn't be read (storage error). Changes still work in memory but
   * are not written, so a stored list that may be intact is never overwritten by a partial one.
   * A later sign-in or app start reads it again.
   */
  persistable: boolean;
  /** Latest hydration request; results of older requests are ignored. */
  hydrationRequestId: number;
  entries: Record<string, FavouriteEntry>;
};

const initialState: FavouritesState = {
  userId: null,
  hydrated: false,
  persistable: true,
  hydrationRequestId: 0,
  entries: {},
};

const hasEntry = (state: FavouritesState, id: string) => Object.prototype.hasOwnProperty.call(state.entries, id);

const favouritesSlice = createSlice({
  name: 'favourites',
  initialState,
  reducers: {
    /** Toggles an item: saves a snapshot (with `savedAt`) or removes it. Ignored until hydrated. */
    toggleFavourite: {
      reducer(state, action: PayloadAction<{ item: DiscoveryItem; savedAt: string }>) {
        const { item, savedAt } = action.payload;
        if (!state.hydrated || !parseDiscoveryId(item.id)) return;
        if (hasEntry(state, item.id)) {
          delete state.entries[item.id];
        } else {
          state.entries[item.id] = { item, savedAt };
        }
      },
      // The timestamp is taken here (not in the reducer) to keep the reducer pure.
      prepare(item: DiscoveryItem, savedAt: string = new Date().toISOString()) {
        return { payload: { item, savedAt } };
      },
    },
    /** Removes an item by discovery ID; a no-op if it isn't saved (or not yet hydrated). */
    removeFavourite(state, action: PayloadAction<string>) {
      if (state.hydrated && hasEntry(state, action.payload)) {
        delete state.entries[action.payload];
      }
    },
    /** Persistence listener: starts loading `userId`'s favourites (clears any previous user's). */
    favouritesHydrationStarted(state, action: PayloadAction<{ userId: number; requestId: number }>) {
      return { ...initialState, userId: action.payload.userId, hydrationRequestId: action.payload.requestId };
    },
    /** Persistence listener: the read finished. Ignored unless it answers the latest request. */
    favouritesHydrated(
      state,
      action: PayloadAction<{ userId: number; requestId: number; entries: FavouriteEntry[]; persistable: boolean }>
    ) {
      const { userId, requestId, entries, persistable } = action.payload;
      if (state.userId !== userId || state.hydrationRequestId !== requestId) return;
      state.hydrated = true;
      state.persistable = persistable;
      state.entries = {};
      for (const entry of entries) {
        if (!hasEntry(state, entry.item.id)) state.entries[entry.item.id] = entry;
      }
    },
    /** Persistence listener, on sign-out: forgets the favourites in memory (storage untouched). */
    favouritesReset(state) {
      return { ...initialState, hydrationRequestId: state.hydrationRequestId };
    },
  },
});

export const { toggleFavourite, removeFavourite, favouritesHydrationStarted, favouritesHydrated, favouritesReset } =
  favouritesSlice.actions;
export const favouritesReducer = favouritesSlice.reducer;

// --- Selectors ---------------------------------------------------------------------------------

const selectEntries = (state: RootState) => state.favourites.entries;

const newestFirst = (a: FavouriteEntry, b: FavouriteEntry) =>
  Date.parse(b.savedAt) - Date.parse(a.savedAt) || a.item.id.localeCompare(b.item.id);

/** Saved entries (item + `savedAt`), newest saved first. Empty before hydration. */
export const selectFavouriteEntries = createSelector([selectEntries], (entries) =>
  Object.values(entries).sort(newestFirst)
);

/** Saved items, newest saved first. Empty before hydration. */
export const selectFavourites = createSelector([selectFavouriteEntries], (entries) =>
  entries.map((entry) => entry.item)
);

/** `useAppSelector(selectIsFavourite(item.id))`. False before hydration. */
export const selectIsFavourite = (id: string) => (state: RootState) =>
  Object.prototype.hasOwnProperty.call(state.favourites.entries, id);

/** True once the signed-in user's favourites are loaded (UI can enable favourite controls). */
export const selectFavouritesHydrated = (state: RootState) =>
  state.favourites.hydrated && state.favourites.userId !== null && state.favourites.userId === state.auth.user?.id;

/**
 * True when the signed-in user's stored favourites couldn't be read this session (storage error), so
 * an empty list doesn't mean "none saved" (T29 says so instead of "No favourites yet").
 */
export const selectFavouritesReadFailed = (state: RootState) =>
  selectFavouritesHydrated(state) && !state.favourites.persistable;
