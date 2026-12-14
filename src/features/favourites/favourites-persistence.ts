import { isAnyOf, type TypedStartListening } from '@reduxjs/toolkit';

import {
  favouritesHydrated,
  favouritesHydrationStarted,
  favouritesReset,
  removeFavourite,
  selectFavouriteEntries,
  toggleFavourite,
} from '@/features/favourites/favourites-slice';
import { favouritesStorageKey, parseStoredFavourites } from '@/features/favourites/favourites-storage';
import type { FavouriteEntry } from '@/features/favourites/types';
import { readJson, writeJson, type LocalReadResult } from '@/services/storage/local-storage';
import type { RootState } from '@/store';

/*
 * Per-user favourites persistence (T27), registered on each store's listener middleware.
 *
 * Hydration: whenever the signed-in user's ID differs from the favourites' owner (sign-in, session
 * restore, user switch, sign-out, or a store created with a preloaded user), the listener
 * re-syncs. Signed out → reset in memory. Signed in → read `orbitly.favourites.v1.<id>`.
 *   - A token refresh keeps the same user ID, so it never reloads or resets the favourites.
 *   - Stale reads can't win: a newer sync cancels the older one (`cancelActiveListeners`), and the
 *     reducer also ignores results whose user/request ID isn't the latest.
 *
 * Writes: after `toggleFavourite`/`removeFavourite` changed the owner's (hydrated, persistable)
 * favourites while they are signed in. Nothing is written before hydration, for signed-out
 * changes, or when nothing changed.
 *
 * Ordering: storage operations on the same key run one at a time, in order (one queue per key and
 * store; different users' keys never wait for each other).
 *   - A write snapshots the list when it is queued (so a pending write still saves *that* user's
 *     list even if they log out meanwhile).
 *   - A queued write is skipped when a newer write for the same key is queued behind it (only the
 *     newest list matters), so an older write can never land after a newer one.
 *   - A hydration read waits for that key's pending writes, so re-signing in never reads an
 *     outdated list.
 * Logout never deletes a stored list (D9).
 */

export type FavouritesStartListening = TypedStartListening<RootState>;

const selectAuthUserId = (state: RootState): number | null => state.auth.user?.id ?? null;

/** Runs storage operations on the same key one at a time, in the order they were queued. */
function createStorageQueue() {
  const tails = new Map<string, Promise<unknown>>();
  const newestWrite = new Map<string, number>();
  let writeCount = 0;

  const run = <T>(key: string, task: () => Promise<T>): Promise<T> => {
    const previous = tails.get(key) ?? Promise.resolve();
    const result = previous.then(task, task);
    tails.set(key, result.catch(() => undefined));
    return result;
  };

  return {
    read: <T>(key: string, task: () => Promise<T>) => run(key, task),
    write(key: string, entries: FavouriteEntry[]): Promise<void> {
      const version = ++writeCount;
      newestWrite.set(key, version);
      return run(key, async () => {
        if (newestWrite.get(key) !== version) return; // a newer list for this key is queued
        await writeJson(key, entries); // never throws; a failed write is retried by the next change
      });
    },
  };
}

function toHydration(result: LocalReadResult<FavouriteEntry[]>): { entries: FavouriteEntry[]; persistable: boolean } {
  switch (result.status) {
    case 'found':
      return { entries: result.value, persistable: true };
    case 'missing':
    case 'invalid': // corrupt data is unusable anyway: start empty and let the next change replace it
      return { entries: [], persistable: true };
    case 'error': // the stored list may be intact: never overwrite it this session
      return { entries: [], persistable: false };
  }
}

export function startFavouritesPersistence(startListening: FavouritesStartListening) {
  const queue = createStorageQueue();
  let lastRequestId = 0;

  // Hydrate / reset whenever the signed-in user and the favourites' owner differ.
  startListening({
    predicate: (_action, state) => selectAuthUserId(state) !== state.favourites.userId,
    effect: async (_action, listenerApi) => {
      listenerApi.cancelActiveListeners(); // an older, still-pending hydration is abandoned
      const userId = selectAuthUserId(listenerApi.getState());
      if (userId === null) {
        listenerApi.dispatch(favouritesReset());
        return;
      }
      const requestId = ++lastRequestId;
      listenerApi.dispatch(favouritesHydrationStarted({ userId, requestId }));
      const key = favouritesStorageKey(userId);
      // `pause` throws (ending this effect quietly) if a newer sync cancelled this one meanwhile.
      const result = await listenerApi.pause(queue.read(key, () => readJson(key, parseStoredFavourites)));
      listenerApi.dispatch(favouritesHydrated({ userId, requestId, ...toHydration(result) }));
    },
  });

  // Persist the owner's list after a change.
  startListening({
    matcher: isAnyOf(toggleFavourite, removeFavourite),
    effect: (_action, listenerApi) => {
      const before = listenerApi.getOriginalState().favourites;
      const state = listenerApi.getState();
      const after = state.favourites;
      if (before.entries === after.entries) return; // nothing changed (e.g. removing an unsaved ID)
      if (!after.hydrated || !after.persistable || after.userId === null) return;
      if (after.userId !== selectAuthUserId(state)) return; // only the signed-in user's own list
      void queue.write(favouritesStorageKey(after.userId), selectFavouriteEntries(state));
    },
  });
}
