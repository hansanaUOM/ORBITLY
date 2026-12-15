import AsyncStorage from '@react-native-async-storage/async-storage';
import { waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';

import { signedIn, signedOut } from '@/features/auth/auth-slice';
import { logOut } from '@/features/auth/logout';
import { SESSION_STORAGE_KEY } from '@/features/auth/session-storage';
import { restoreSession } from '@/features/auth/session-restore';
import type { AuthUser } from '@/features/auth/types';
import { apodImageCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { normalizeApod, normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import {
  removeFavourite,
  selectFavourites,
  selectFavouritesHydrated,
  selectIsFavourite,
  toggleFavourite,
} from '@/features/favourites/favourites-slice';
import { setupStore, type AppStore } from '@/store';
import { interceptNextRead } from '@/test-utils/async-storage';
import { resetSecureStoreMock, type SecureStoreMock } from '@/test-utils/secure-store-mock';

// logOut() clears the session in SecureStore first (T16): use the in-memory stand-in.
jest.mock('expo-secure-store', () =>
  jest
    .requireActual<typeof import('@/test-utils/secure-store-mock')>('@/test-utils/secure-store-mock')
    .createSecureStoreMock()
);
const secureStore = SecureStore as unknown as SecureStoreMock;

// Real stores (each with its own persistence listener) + the official AsyncStorage mock.
const storage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

const asItem = (item: DiscoveryItem | null): DiscoveryItem => {
  if (!item) throw new Error('fixture did not normalise');
  return item;
};
const NEWS = asItem(normalizeNewsArticle(newsArticlesPage.results[0]));
const NEWS_2 = asItem(normalizeNewsArticle(newsArticlesPage.results[1]));
const APOD = asItem(normalizeApod(apodImageCurrent));

const T1 = '2026-12-14T08:00:00.000Z';
const T2 = '2026-12-14T09:00:00.000Z';

const makeUser = (id: number, firstName: string): AuthUser => ({
  id,
  username: firstName.toLowerCase(),
  firstName,
  lastName: 'Tester',
  email: `${firstName.toLowerCase()}@example.com`,
  image: '',
});
const EMILY = makeUser(1, 'Emily');
const MICHAEL = makeUser(2, 'Michael');
const KEY_1 = 'orbitly.favourites.v1.1';
const KEY_2 = 'orbitly.favourites.v1.2';

const stored = async (key: string) => {
  const raw = await AsyncStorage.getItem(key);
  return raw === null ? null : JSON.parse(raw);
};
const savedIds = (store: AppStore) => selectFavourites(store.getState()).map((item) => item.id);
const writesTo = (key: string) => storage.setItem.mock.calls.filter(([k]) => k === key).length;

/** A storage call the test finishes later. */
function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

async function signInAndHydrate(store: AppStore, user: AuthUser) {
  store.dispatch(signedIn(user));
  await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
  resetSecureStoreMock(secureStore);
});

describe('hydration', () => {
  it("restores the user's favourites after sign-in, newest first", async () => {
    await AsyncStorage.setItem(KEY_1, JSON.stringify([{ item: NEWS, savedAt: T1 }, { item: APOD, savedAt: T2 }]));
    const store = setupStore();

    await signInAndHydrate(store, EMILY);

    expect(savedIds(store)).toEqual([APOD.id, NEWS.id]);
    expect(storage.getItem).toHaveBeenCalledWith(KEY_1);
  });

  it("restores the user's favourites after a session restore on launch", async () => {
    await AsyncStorage.setItem(KEY_1, JSON.stringify([{ item: NEWS, savedAt: T1 }]));
    const store = setupStore();
    store.dispatch(restoreSession.pending('launch', undefined));

    store.dispatch(restoreSession.fulfilled(EMILY, 'launch', undefined));

    await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));
    expect(savedIds(store)).toEqual([NEWS.id]);
  });

  it('hydrates a store created with an already signed-in user', async () => {
    await AsyncStorage.setItem(KEY_1, JSON.stringify([{ item: APOD, savedAt: T1 }]));

    const store = setupStore({ auth: { status: 'signedIn', user: EMILY } });

    await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));
    expect(savedIds(store)).toEqual([APOD.id]);
  });

  it('starts empty (hydrated) for a user with nothing stored', async () => {
    const store = setupStore();

    await signInAndHydrate(store, EMILY);

    expect(savedIds(store)).toEqual([]);
  });

  it('does not write anything when hydrating (the initial empty list is never persisted)', async () => {
    const store = setupStore();

    await signInAndHydrate(store, EMILY);
    store.dispatch(signedOut());
    await signInAndHydrate(store, MICHAEL);

    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('starts empty after corrupt stored data, and the next change replaces it', async () => {
    await AsyncStorage.setItem(KEY_1, '{"not": "a list"');
    const store = setupStore();
    await signInAndHydrate(store, EMILY);
    expect(savedIds(store)).toEqual([]);

    store.dispatch(toggleFavourite(NEWS, T1));

    await waitFor(async () => expect(await stored(KEY_1)).toEqual([{ item: NEWS, savedAt: T1 }]));
  });

  it('a token refresh (same user signed in again) does not reload or reset favourites', async () => {
    const store = setupStore();
    await signInAndHydrate(store, EMILY);
    store.dispatch(toggleFavourite(NEWS, T1));
    const reads = storage.getItem.mock.calls.length;

    store.dispatch(signedIn({ ...EMILY })); // e.g. session validation after a refresh

    expect(storage.getItem.mock.calls.length).toBe(reads);
    expect(savedIds(store)).toEqual([NEWS.id]);
    expect(selectFavouritesHydrated(store.getState())).toBe(true);
  });
});

describe('writing', () => {
  it('persists a change under the signed-in user’s own key (full snapshots, newest first)', async () => {
    const store = setupStore();
    await signInAndHydrate(store, EMILY);

    store.dispatch(toggleFavourite(NEWS, T1));
    store.dispatch(toggleFavourite(APOD, T2));

    await waitFor(async () =>
      expect(await stored(KEY_1)).toEqual([
        { item: APOD, savedAt: T2 },
        { item: NEWS, savedAt: T1 },
      ])
    );
    expect(storage.setItem.mock.calls.every(([key]) => key === KEY_1)).toBe(true);
  });

  it('persists removals', async () => {
    await AsyncStorage.setItem(KEY_1, JSON.stringify([{ item: NEWS, savedAt: T1 }, { item: APOD, savedAt: T2 }]));
    const store = setupStore();
    await signInAndHydrate(store, EMILY);

    store.dispatch(removeFavourite(APOD.id));

    await waitFor(async () => expect(await stored(KEY_1)).toEqual([{ item: NEWS, savedAt: T1 }]));
  });

  it('does not write when nothing changed (removing an unsaved ID)', async () => {
    const store = setupStore();
    await signInAndHydrate(store, EMILY);

    store.dispatch(removeFavourite('news-123'));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('never persists while signed out (changes are ignored)', async () => {
    const store = setupStore();
    store.dispatch(signedOut());

    store.dispatch(toggleFavourite(NEWS, T1));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(selectIsFavourite(NEWS.id)(store.getState())).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('keeps the change in memory when a write fails, without crashing; the next change saves everything', async () => {
    const store = setupStore();
    await signInAndHydrate(store, EMILY);
    storage.setItem.mockRejectedValueOnce(new Error('Disk full'));

    store.dispatch(toggleFavourite(NEWS, T1));
    await waitFor(() => expect(storage.setItem).toHaveBeenCalledTimes(1));
    expect(selectIsFavourite(NEWS.id)(store.getState())).toBe(true);

    store.dispatch(toggleFavourite(APOD, T2));
    await waitFor(async () =>
      expect(await stored(KEY_1)).toEqual([
        { item: APOD, savedAt: T2 },
        { item: NEWS, savedAt: T1 },
      ])
    );
  });
});

describe('logout and user switching', () => {
  it('logging out keeps the stored favourites (memory is cleared); signing in again restores them', async () => {
    const store = setupStore();
    await signInAndHydrate(store, EMILY);
    store.dispatch(toggleFavourite(NEWS, T1));
    await waitFor(async () => expect(await stored(KEY_1)).toHaveLength(1));

    store.dispatch(signedOut());

    await waitFor(() => expect(store.getState().favourites.userId).toBeNull());
    expect(savedIds(store)).toEqual([]);
    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(await stored(KEY_1)).toEqual([{ item: NEWS, savedAt: T1 }]);

    await signInAndHydrate(store, EMILY);
    expect(savedIds(store)).toEqual([NEWS.id]);
  });

  it('the real logout (logOut thunk) clears the session but keeps the stored favourites', async () => {
    secureStore.__entries.set(SESSION_STORAGE_KEY, 'saved-session');
    const store = setupStore();
    await signInAndHydrate(store, EMILY);
    store.dispatch(toggleFavourite(APOD, T1));
    await waitFor(async () => expect(await stored(KEY_1)).toHaveLength(1));

    await store.dispatch(logOut()).unwrap();

    expect(secureStore.__entries.has(SESSION_STORAGE_KEY)).toBe(false);
    await waitFor(() => expect(store.getState().favourites.userId).toBeNull());
    expect(await stored(KEY_1)).toEqual([{ item: APOD, savedAt: T1 }]);
  });

  it('keeps each user’s favourites separate', async () => {
    const store = setupStore();
    await signInAndHydrate(store, EMILY);
    store.dispatch(toggleFavourite(NEWS, T1));
    store.dispatch(signedOut());
    await signInAndHydrate(store, MICHAEL);

    expect(savedIds(store)).toEqual([]);
    store.dispatch(toggleFavourite(APOD, T2));

    await waitFor(async () => expect(await stored(KEY_2)).toEqual([{ item: APOD, savedAt: T2 }]));
    expect(await stored(KEY_1)).toEqual([{ item: NEWS, savedAt: T1 }]);
  });

  it('switching directly to another user loads that user’s list', async () => {
    await AsyncStorage.setItem(KEY_2, JSON.stringify([{ item: NEWS_2, savedAt: T1 }]));
    const store = setupStore();
    await signInAndHydrate(store, EMILY);
    store.dispatch(toggleFavourite(NEWS, T1));

    await signInAndHydrate(store, MICHAEL);

    expect(savedIds(store)).toEqual([NEWS_2.id]);
  });
});

describe('race conditions', () => {
  it('a slow read for a previous user cannot replace the new user’s favourites', async () => {
    await AsyncStorage.setItem(KEY_1, JSON.stringify([{ item: NEWS, savedAt: T1 }]));
    await AsyncStorage.setItem(KEY_2, JSON.stringify([{ item: APOD, savedAt: T2 }]));
    const slowRead = deferred<string | null>();
    interceptNextRead(KEY_1, () => slowRead.promise); // Emily's read hangs
    const store = setupStore();

    store.dispatch(signedIn(EMILY));
    store.dispatch(signedOut());
    await signInAndHydrate(store, MICHAEL);
    slowRead.resolve(JSON.stringify([{ item: NEWS, savedAt: T1 }])); // Emily's data arrives late
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(store.getState().favourites.userId).toBe(2);
    expect(savedIds(store)).toEqual([APOD.id]);
  });

  it('a slow read is ignored if the user logged out meanwhile', async () => {
    const slowRead = deferred<string | null>();
    interceptNextRead(KEY_1, () => slowRead.promise);
    const store = setupStore();

    store.dispatch(signedIn(EMILY));
    store.dispatch(signedOut());
    slowRead.resolve(JSON.stringify([{ item: NEWS, savedAt: T1 }]));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(store.getState().favourites).toMatchObject({ userId: null, hydrated: false, entries: {} });
  });

  it('a slow older write cannot overwrite a newer one (writes are applied in order)', async () => {
    const store = setupStore();
    await signInAndHydrate(store, EMILY);
    const slowWrite = deferred<void>();
    const realSetItem = storage.setItem.getMockImplementation();
    storage.setItem.mockImplementationOnce(async (key, value) => {
      await slowWrite.promise; // the first write is slow…
      return realSetItem?.(key, value);
    });

    store.dispatch(toggleFavourite(NEWS, T1)); // write #1: [NEWS] (slow)
    store.dispatch(toggleFavourite(APOD, T2)); // write #2: [APOD, NEWS]
    await new Promise((resolve) => setTimeout(resolve, 0));
    slowWrite.resolve();

    await waitFor(async () =>
      expect(await stored(KEY_1)).toEqual([
        { item: APOD, savedAt: T2 },
        { item: NEWS, savedAt: T1 },
      ])
    );
    // The newest list is the last one written.
    const lastWrite = storage.setItem.mock.calls.at(-1);
    expect(JSON.parse(lastWrite?.[1] ?? 'null')).toHaveLength(2);
  });

  it('rapid changes collapse into fewer writes, ending with the newest list', async () => {
    const store = setupStore();
    await signInAndHydrate(store, EMILY);

    store.dispatch(toggleFavourite(NEWS, T1));
    store.dispatch(toggleFavourite(APOD, T2));
    store.dispatch(toggleFavourite(NEWS, T1)); // NEWS off again

    await waitFor(async () => expect(await stored(KEY_1)).toEqual([{ item: APOD, savedAt: T2 }]));
    expect(writesTo(KEY_1)).toBeLessThanOrEqual(2);
  });

  it('a write still pending at logout saves that user’s list (to their key only)', async () => {
    const store = setupStore();
    await signInAndHydrate(store, EMILY);
    const slowWrite = deferred<void>();
    const realSetItem = storage.setItem.getMockImplementation();
    storage.setItem.mockImplementationOnce(async (key, value) => {
      await slowWrite.promise;
      return realSetItem?.(key, value);
    });

    store.dispatch(toggleFavourite(NEWS, T1));
    store.dispatch(signedOut());
    await signInAndHydrate(store, MICHAEL);
    slowWrite.resolve();

    await waitFor(async () => expect(await stored(KEY_1)).toEqual([{ item: NEWS, savedAt: T1 }]));
    expect(await stored(KEY_2)).toBeNull();
    expect(savedIds(store)).toEqual([]);
  });

  it('signing back in while a write is pending reads the saved list only after the write', async () => {
    const store = setupStore();
    await signInAndHydrate(store, EMILY);
    const slowWrite = deferred<void>();
    const realSetItem = storage.setItem.getMockImplementation();
    storage.setItem.mockImplementationOnce(async (key, value) => {
      await slowWrite.promise;
      return realSetItem?.(key, value);
    });

    store.dispatch(toggleFavourite(NEWS, T1));
    store.dispatch(signedOut());
    store.dispatch(signedIn(EMILY));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(selectFavouritesHydrated(store.getState())).toBe(false); // waiting behind the write
    slowWrite.resolve();

    await waitFor(() => expect(selectFavouritesHydrated(store.getState())).toBe(true));
    expect(savedIds(store)).toEqual([NEWS.id]);
  });
});

describe('unreadable storage', () => {
  it('still becomes usable (in memory) and never overwrites the possibly intact stored list', async () => {
    await AsyncStorage.setItem(KEY_1, JSON.stringify([{ item: NEWS, savedAt: T1 }]));
    storage.setItem.mockClear(); // count only the app's writes
    const store = setupStore();
    interceptNextRead(KEY_1, () => Promise.reject(new Error('Storage unavailable')));

    await signInAndHydrate(store, EMILY);
    store.dispatch(toggleFavourite(APOD, T2));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(selectIsFavourite(APOD.id)(store.getState())).toBe(true);
    expect(store.getState().favourites.persistable).toBe(false);
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(await stored(KEY_1)).toEqual([{ item: NEWS, savedAt: T1 }]);
  });

  it('reads again on the next sign-in and recovers the stored list', async () => {
    await AsyncStorage.setItem(KEY_1, JSON.stringify([{ item: NEWS, savedAt: T1 }]));
    const store = setupStore();
    interceptNextRead(KEY_1, () => Promise.reject(new Error('Storage unavailable')));
    await signInAndHydrate(store, EMILY);
    expect(savedIds(store)).toEqual([]);

    store.dispatch(signedOut());
    await signInAndHydrate(store, EMILY);

    expect(savedIds(store)).toEqual([NEWS.id]);
    expect(store.getState().favourites.persistable).toBe(true);
  });
});
