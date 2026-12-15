import { apodImageCurrent, apodVideoCurrent, newsArticlesPage } from '@/features/discovery/__fixtures__/api-responses';
import { normalizeApod, normalizeNewsArticle } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import {
  favouritesHydrated,
  favouritesHydrationStarted,
  favouritesReducer,
  favouritesReset,
  removeFavourite,
  selectFavouriteEntries,
  selectFavourites,
  selectFavouritesHydrated,
  selectFavouritesReadFailed,
  selectIsFavourite,
  toggleFavourite,
  type FavouritesState,
} from '@/features/favourites/favourites-slice';
import {
  favouritesStorageKey,
  parseStoredDiscoveryItem,
  parseStoredFavourites,
} from '@/features/favourites/favourites-storage';
import type { AuthUser } from '@/features/auth/types';
import type { RootState } from '@/store';

// Realistic snapshots: real API responses through the real normalisers.
const asItem = (item: DiscoveryItem | null): DiscoveryItem => {
  if (!item) throw new Error('fixture did not normalise');
  return item;
};
const NEWS = asItem(normalizeNewsArticle(newsArticlesPage.results[0]));
const NEWS_2 = asItem(normalizeNewsArticle(newsArticlesPage.results[1]));
const APOD = asItem(normalizeApod(apodImageCurrent));
const VIDEO = asItem(normalizeApod(apodVideoCurrent));

const T1 = '2026-12-14T08:00:00.000Z';
const T2 = '2026-12-14T09:00:00.000Z';
const T3 = '2026-12-14T10:00:00.000Z';

const user = (id: number): AuthUser => ({
  id,
  username: `user${id}`,
  firstName: 'Test',
  lastName: 'User',
  email: `user${id}@example.com`,
  image: '',
});

const initial = favouritesReducer(undefined, { type: '@@INIT' });

/** A hydrated state for `userId` with the given entries. */
function hydratedFor(userId: number, entries: FavouritesState['entries'] = {}): FavouritesState {
  let state = favouritesReducer(initial, favouritesHydrationStarted({ userId, requestId: 1 }));
  state = favouritesReducer(
    state,
    favouritesHydrated({ userId, requestId: 1, entries: Object.values(entries), persistable: true })
  );
  return state;
}

const rootState = (favourites: FavouritesState, authUser: AuthUser | null = user(1)) =>
  ({ favourites, auth: { status: authUser ? 'signedIn' : 'signedOut', user: authUser } }) as unknown as RootState;

describe('favourites reducer', () => {
  it('adds an item with its full snapshot and savedAt', () => {
    const state = favouritesReducer(hydratedFor(1), toggleFavourite(APOD, T1));

    expect(state.entries).toEqual({ [APOD.id]: { item: APOD, savedAt: T1 } });
    // The whole DiscoveryItem is kept (incl. optional credit), so it can be shown offline.
    expect(state.entries[APOD.id].item).toEqual(APOD);
    expect(state.entries[APOD.id].item.credit).toBe('Marcin Rosadziński');
  });

  it('stamps savedAt automatically when none is given', () => {
    const before = Date.now();
    const state = favouritesReducer(hydratedFor(1), toggleFavourite(NEWS));

    const savedAt = Date.parse(state.entries[NEWS.id].savedAt);
    expect(savedAt).toBeGreaterThanOrEqual(before);
    expect(savedAt).toBeLessThanOrEqual(Date.now());
  });

  it('removes an item with removeFavourite', () => {
    let state = favouritesReducer(hydratedFor(1), toggleFavourite(NEWS, T1));
    state = favouritesReducer(state, removeFavourite(NEWS.id));

    expect(state.entries).toEqual({});
  });

  it('toggling a saved item removes it', () => {
    let state = favouritesReducer(hydratedFor(1), toggleFavourite(NEWS, T1));
    state = favouritesReducer(state, toggleFavourite(NEWS, T2));

    expect(state.entries).toEqual({});
  });

  it('never creates duplicates: entries are keyed by the canonical discovery ID', () => {
    let state = favouritesReducer(hydratedFor(1), toggleFavourite(NEWS, T1));
    state = favouritesReducer(state, toggleFavourite(APOD, T2));
    state = favouritesReducer(state, toggleFavourite(APOD, T3)); // removes
    state = favouritesReducer(state, toggleFavourite(APOD, T3)); // adds again, once

    expect(Object.keys(state.entries).sort()).toEqual([APOD.id, NEWS.id].sort());
  });

  it('keeps the original savedAt of a saved item while other items change', () => {
    let state = favouritesReducer(hydratedFor(1), toggleFavourite(NEWS, T1));
    state = favouritesReducer(state, toggleFavourite(APOD, T2));
    state = favouritesReducer(state, toggleFavourite(APOD, T3)); // APOD off

    expect(state.entries[NEWS.id].savedAt).toBe(T1);
  });

  it('keeps the original savedAt when hydration meets the same ID twice', () => {
    const state = favouritesReducer(
      favouritesReducer(initial, favouritesHydrationStarted({ userId: 1, requestId: 1 })),
      favouritesHydrated({
        userId: 1,
        requestId: 1,
        entries: [
          { item: NEWS, savedAt: T1 },
          { item: { ...NEWS, title: 'Changed later' }, savedAt: T3 },
        ],
        persistable: true,
      })
    );

    expect(state.entries[NEWS.id]).toEqual({ item: NEWS, savedAt: T1 });
  });

  it('is safe to remove an item that is not saved (state unchanged)', () => {
    const state = favouritesReducer(hydratedFor(1), toggleFavourite(NEWS, T1));

    expect(favouritesReducer(state, removeFavourite('news-1'))).toBe(state);
  });

  it('ignores changes before hydration and after reset (they could not be persisted safely)', () => {
    const loading = favouritesReducer(initial, favouritesHydrationStarted({ userId: 1, requestId: 1 }));

    expect(favouritesReducer(loading, toggleFavourite(NEWS, T1))).toBe(loading);
    expect(favouritesReducer(initial, toggleFavourite(NEWS, T1))).toBe(initial);
  });

  it('ignores an item whose ID is not a canonical discovery ID', () => {
    const state = hydratedFor(1);

    expect(favouritesReducer(state, toggleFavourite({ ...NEWS, id: '__proto__' }, T1))).toBe(state);
  });

  it('ignores a hydration result for another user or an older request', () => {
    const loading = favouritesReducer(initial, favouritesHydrationStarted({ userId: 2, requestId: 7 }));
    const result = { entries: [{ item: NEWS, savedAt: T1 }], persistable: true };

    expect(favouritesReducer(loading, favouritesHydrated({ userId: 1, requestId: 7, ...result }))).toBe(loading);
    expect(favouritesReducer(loading, favouritesHydrated({ userId: 2, requestId: 6, ...result }))).toBe(loading);
    expect(favouritesReducer(loading, favouritesHydrated({ userId: 2, requestId: 7, ...result })).entries).toEqual({
      [NEWS.id]: { item: NEWS, savedAt: T1 },
    });
  });

  it('starting another user’s hydration clears the previous user’s favourites (isolation)', () => {
    const userOne = favouritesReducer(hydratedFor(1), toggleFavourite(NEWS, T1));
    const userTwo = favouritesReducer(userOne, favouritesHydrationStarted({ userId: 2, requestId: 2 }));

    expect(userTwo).toMatchObject({ userId: 2, hydrated: false, entries: {} });
  });

  it('reset forgets everything in memory', () => {
    const state = favouritesReducer(favouritesReducer(hydratedFor(1), toggleFavourite(NEWS, T1)), favouritesReset());

    expect(state).toMatchObject({ userId: null, hydrated: false, entries: {} });
  });
});

describe('favourites selectors', () => {
  const state = (() => {
    let s = hydratedFor(1);
    s = favouritesReducer(s, toggleFavourite(NEWS, T2));
    s = favouritesReducer(s, toggleFavourite(APOD, T3));
    s = favouritesReducer(s, toggleFavourite(VIDEO, T1));
    return s;
  })();

  it('selectFavourites returns the items newest saved first', () => {
    expect(selectFavourites(rootState(state)).map((item) => item.id)).toEqual([APOD.id, NEWS.id, VIDEO.id]);
    expect(selectFavouriteEntries(rootState(state)).map((entry) => entry.savedAt)).toEqual([T3, T2, T1]);
  });

  it('selectFavourites is memoised (same array for the same state)', () => {
    const root = rootState(state);
    expect(selectFavourites(root)).toBe(selectFavourites(root));
  });

  it('selectIsFavourite reports saved and unsaved IDs', () => {
    expect(selectIsFavourite(APOD.id)(rootState(state))).toBe(true);
    expect(selectIsFavourite(NEWS_2.id)(rootState(state))).toBe(false);
    expect(selectIsFavourite('constructor')(rootState(state))).toBe(false);
  });

  it('is safe before hydration: empty lists, nothing saved, not hydrated', () => {
    const loading = favouritesReducer(initial, favouritesHydrationStarted({ userId: 1, requestId: 1 }));

    expect(selectFavourites(rootState(loading))).toEqual([]);
    expect(selectIsFavourite(NEWS.id)(rootState(loading))).toBe(false);
    expect(selectFavouritesHydrated(rootState(loading))).toBe(false);
    expect(selectFavouritesHydrated(rootState(initial, null))).toBe(false);
  });

  it('selectFavouritesReadFailed is true only for the signed-in owner whose stored list was unreadable', () => {
    const unreadable = favouritesReducer(
      favouritesReducer(initial, favouritesHydrationStarted({ userId: 1, requestId: 1 })),
      favouritesHydrated({ userId: 1, requestId: 1, entries: [], persistable: false })
    );

    expect(selectFavouritesReadFailed(rootState(unreadable, user(1)))).toBe(true);
    expect(selectFavouritesReadFailed(rootState(unreadable, user(2)))).toBe(false);
    expect(selectFavouritesReadFailed(rootState(state, user(1)))).toBe(false);
    expect(selectFavouritesReadFailed(rootState(initial, null))).toBe(false);
  });

  it('selectFavouritesHydrated is true only for the signed-in owner', () => {
    expect(selectFavouritesHydrated(rootState(state, user(1)))).toBe(true);
    expect(selectFavouritesHydrated(rootState(state, user(2)))).toBe(false);
    expect(selectFavouritesHydrated(rootState(state, null))).toBe(false);
  });
});

describe('favourites storage format', () => {
  it('uses a per-user key built from the numeric user ID', () => {
    expect(favouritesStorageKey(1)).toBe('orbitly.favourites.v1.1');
    expect(favouritesStorageKey(208)).toBe('orbitly.favourites.v1.208');
    expect(() => favouritesStorageKey(0)).toThrow();
    expect(() => favouritesStorageKey(1.5)).toThrow();
    expect(() => favouritesStorageKey(Number.NaN)).toThrow();
  });

  it('round-trips real snapshots (JSON) without losing fields', () => {
    const stored = JSON.parse(JSON.stringify([{ item: APOD, savedAt: T1 }, { item: NEWS, savedAt: T2 }]));

    expect(parseStoredFavourites(stored)).toEqual([
      { item: APOD, savedAt: T1 },
      { item: NEWS, savedAt: T2 },
    ]);
  });

  it('treats a non-list as corrupt (null)', () => {
    expect(parseStoredFavourites({ items: [] })).toBeNull();
    expect(parseStoredFavourites('[]')).toBeNull();
    expect(parseStoredFavourites(null)).toBeNull();
  });

  it('drops invalid entries and keeps the valid ones', () => {
    const entries = parseStoredFavourites([
      { item: NEWS, savedAt: T1 },
      { item: NEWS_2, savedAt: 'yesterday' },
      { item: { ...APOD, id: 'apod-2026-02-30' }, savedAt: T1 },
      { item: { ...APOD, sourceId: '2026-12-12' }, savedAt: T1 },
      { item: { ...VIDEO, imageUrl: 'http://insecure.example/frame.jpg' }, savedAt: T1 },
      { item: { ...VIDEO, mediaType: 'hologram' }, savedAt: T1 },
      { item: { ...VIDEO, title: '   ' }, savedAt: T1 },
      null,
      'news-1',
    ]);

    expect(entries).toEqual([{ item: NEWS, savedAt: T1 }]);
  });

  it('rebuilds items from known fields only (unknown stored fields are dropped)', () => {
    expect(parseStoredDiscoveryItem({ ...NEWS, injected: '<script>', accessToken: 'x' })).toEqual(NEWS);
  });

  // Shared by favourites and the feed cache (T32), so a wrongly typed field must never reach a screen.
  it.each([
    ['a list instead of an object', [NEWS]],
    ['a string', 'news-1'],
    ['a non-string summary', { ...NEWS, summary: null }],
    ['a non-string publisher', { ...NEWS, sourceName: 42 }],
    ['a non-string credit', { ...APOD, credit: { name: 'NASA' } }],
    ['a non-string publish date', { ...NEWS, publishedAt: 1765699200000 }],
    ['a non-string external link', { ...NEWS, externalUrl: { href: 'https://example.com' } }],
    ['a missing ID', { ...NEWS, id: undefined }],
  ])('rejects a stored item with %s', (_case, value) => {
    expect(parseStoredDiscoveryItem(value)).toBeNull();
    expect(parseStoredFavourites([{ item: value, savedAt: T1 }])).toEqual([]);
  });

  it('keeps a stored credit, and drops an empty one instead of showing a blank attribution', () => {
    expect(parseStoredDiscoveryItem({ ...APOD, credit: 'NASA, ESA' })).toEqual({ ...APOD, credit: 'NASA, ESA' });
    expect(parseStoredDiscoveryItem({ ...APOD, credit: '' })).not.toHaveProperty('credit');
  });
});

describe('favourites ordering', () => {
  it('orders items saved at the same instant by ID, so the list never reshuffles between renders or launches', () => {
    const saveInOrder = (items: DiscoveryItem[]) =>
      selectFavourites(rootState(items.reduce((s, item) => favouritesReducer(s, toggleFavourite(item, T1)), hydratedFor(1))));

    const expected = [APOD.id, NEWS.id, NEWS_2.id].sort();
    expect(saveInOrder([NEWS, APOD, NEWS_2]).map((item) => item.id)).toEqual(expected);
    expect(saveInOrder([NEWS_2, NEWS, APOD]).map((item) => item.id)).toEqual(expected);
  });
});
