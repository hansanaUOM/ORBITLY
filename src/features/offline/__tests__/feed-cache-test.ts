import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  apodImageCurrent,
  apodVideoCurrent,
  newsArticlesPage,
} from '@/features/discovery/__fixtures__/api-responses';
import { normalizeApod, normalizeNewsArticles } from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';
import {
  FEED_CACHE_VERSION,
  feedCacheStorageKey,
  loadFeedCache,
  saveFeedCache,
  type FeedCacheRecord,
  type FeedSource,
} from '@/features/offline/feed-cache';

const storage = AsyncStorage as jest.Mocked<typeof AsyncStorage>;

// Real API fixtures through the real normalisers.
const NEWS: DiscoveryItem[] = normalizeNewsArticles(newsArticlesPage.results);
const APOD: DiscoveryItem[] = [apodImageCurrent, apodVideoCurrent].map((dto) => {
  const item = normalizeApod(dto);
  if (!item) throw new Error('fixture did not normalise');
  return item;
});
const NOW = Date.parse('2026-12-14T10:30:00.000Z');
const LATER = Date.parse('2026-12-14T11:00:00.000Z');

const stored = async (source: FeedSource): Promise<unknown> => {
  const raw = await AsyncStorage.getItem(feedCacheStorageKey(source));
  return raw === null ? null : JSON.parse(raw);
};
const store = (source: FeedSource, value: unknown) =>
  AsyncStorage.setItem(feedCacheStorageKey(source), JSON.stringify(value));
const validRecord = (source: FeedSource, items: DiscoveryItem[]): FeedCacheRecord => ({
  version: FEED_CACHE_VERSION,
  source,
  savedAt: new Date(NOW).toISOString(),
  items,
});

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.clearAllMocks();
});

describe('feed cache keys', () => {
  it('uses one versioned key per source', () => {
    expect(feedCacheStorageKey('news')).toBe('orbitly.feedCache.v1.news');
    expect(feedCacheStorageKey('apod')).toBe('orbitly.feedCache.v1.apod');
  });
});

describe('saveFeedCache', () => {
  it('saves a valid news list as full snapshots with version, source and savedAt', async () => {
    expect(NEWS.length).toBeGreaterThan(1);
    const result = await saveFeedCache('news', NEWS, NOW);

    const expected = validRecord('news', NEWS);
    expect(result).toEqual({ status: 'saved', record: expected });
    expect(await stored('news')).toEqual(expected);
    expect(await stored('apod')).toBeNull();
  });

  it('saves a valid APOD list (image and video) without touching news', async () => {
    await saveFeedCache('news', NEWS, NOW);
    const result = await saveFeedCache('apod', APOD, LATER);

    expect(result).toEqual({
      status: 'saved',
      record: { version: 1, source: 'apod', savedAt: '2026-12-14T11:00:00.000Z', items: APOD },
    });
    expect(await stored('apod')).toEqual({ version: 1, source: 'apod', savedAt: '2026-12-14T11:00:00.000Z', items: APOD });
    expect(await stored('news')).toEqual(validRecord('news', NEWS));
  });

  it('defaults savedAt to the current time', async () => {
    const before = Date.now();
    const result = await saveFeedCache('news', NEWS);
    if (result.status !== 'saved') throw new Error('not saved');
    const savedAt = Date.parse(result.record.savedAt);
    expect(savedAt).toBeGreaterThanOrEqual(before);
    expect(savedAt).toBeLessThanOrEqual(Date.now());
  });

  it('replaces the previous list of the same source on a later success', async () => {
    await saveFeedCache('news', NEWS, NOW);
    await saveFeedCache('news', [NEWS[1]], LATER);
    expect(await stored('news')).toEqual({ version: 1, source: 'news', savedAt: '2026-12-14T11:00:00.000Z', items: [NEWS[1]] });
  });

  it('stores only known DiscoveryItem fields', async () => {
    await saveFeedCache('news', [{ ...NEWS[0], accessToken: 'secret', raw: { a: 1 } }], NOW);
    expect(await stored('news')).toEqual(validRecord('news', [NEWS[0]]));
  });

  it.each([
    ['an empty list', []],
    ['not a list', { results: [] }],
    ['null', null],
    ['raw API DTOs', newsArticlesPage.results],
    ['an item without a title', [NEWS[0], { ...NEWS[1], title: '  ' }]],
    ['an item with a malformed ID', [{ ...NEWS[0], id: 'news-abc', sourceId: 'abc' }]],
    ['an item with a non-HTTPS image', [{ ...NEWS[0], imageUrl: 'http://example.com/a.jpg' }]],
    ['an item of the other source', [NEWS[0], APOD[0]]],
    ['duplicate IDs', [NEWS[0], NEWS[0]]],
  ])('rejects %s and leaves the existing cache untouched', async (_label, items) => {
    await saveFeedCache('news', NEWS, NOW);
    storage.setItem.mockClear();

    expect(await saveFeedCache('news', items, LATER)).toEqual({ status: 'rejected' });
    expect(storage.setItem).not.toHaveBeenCalled();
    expect(await stored('news')).toEqual(validRecord('news', NEWS));
  });

  it('rejects an unknown source', async () => {
    expect(await saveFeedCache('planets' as FeedSource, NEWS, NOW)).toEqual({ status: 'rejected' });
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('reports a storage failure without throwing and without claiming success', async () => {
    await saveFeedCache('news', NEWS, NOW);
    storage.setItem.mockRejectedValueOnce(new Error('disk full'));

    expect(await saveFeedCache('news', [NEWS[0]], LATER)).toEqual({ status: 'error' });
    expect(await stored('news')).toEqual(validRecord('news', NEWS));
  });
});

describe('loadFeedCache', () => {
  it('loads each source independently', async () => {
    await saveFeedCache('news', NEWS, NOW);
    expect(await loadFeedCache('news')).toEqual({ status: 'found', value: validRecord('news', NEWS) });
    expect(await loadFeedCache('apod')).toEqual({ status: 'missing' });

    await saveFeedCache('apod', APOD, NOW);
    expect(await loadFeedCache('apod')).toEqual({ status: 'found', value: validRecord('apod', APOD) });
    expect(await loadFeedCache('news')).toEqual({ status: 'found', value: validRecord('news', NEWS) });
  });

  it('round-trips the saved timestamp exactly', async () => {
    await saveFeedCache('apod', APOD, NOW);
    const result = await loadFeedCache('apod');
    expect(result.status === 'found' && result.value.savedAt).toBe('2026-12-14T10:30:00.000Z');
  });

  it('returns missing when nothing is stored', async () => {
    expect(await loadFeedCache('news')).toEqual({ status: 'missing' });
  });

  it('returns invalid for corrupt JSON', async () => {
    await AsyncStorage.setItem(feedCacheStorageKey('news'), '{"version":1,"items":[');
    expect(await loadFeedCache('news')).toEqual({ status: 'invalid' });
  });

  const record = validRecord('news', NEWS);
  it.each([
    ['a wrong version', { ...record, version: 2 }],
    ['a missing version', { ...record, version: undefined }],
    ['the other source', { ...record, source: 'apod' }],
    ['an invalid timestamp', { ...record, savedAt: 'yesterday' }],
    ['an impossible timestamp', { ...record, savedAt: '2026-13-45T99:99:00.000Z' }],
    ['a missing timestamp', { ...record, savedAt: undefined }],
    ['items that are not a list', { ...record, items: { 0: NEWS[0] } }],
    ['an empty list', { ...record, items: [] }],
    ['an invalid item', { ...record, items: [NEWS[0], { ...NEWS[1], mediaType: 'podcast' }] }],
    ['an item without an ID', { ...record, items: [{ ...NEWS[0], id: undefined }] }],
    ['an item whose ID disagrees with its source ID', { ...record, items: [{ ...NEWS[0], sourceId: '1' }] }],
    ['an APOD item in the news cache', { ...record, items: [APOD[0]] }],
    ['a bare array', NEWS],
    ['a string', 'cache'],
  ])('rejects a record with %s', async (_label, value) => {
    await store('news', value);
    expect(await loadFeedCache('news')).toEqual({ status: 'invalid' });
  });

  it('returns only known item fields from storage', async () => {
    await store('news', { ...record, items: [{ ...NEWS[0], injected: '<script>' }] });
    expect(await loadFeedCache('news')).toEqual({ status: 'found', value: { ...record, items: [NEWS[0]] } });
  });

  it('reports a storage read failure as error without throwing', async () => {
    storage.getItem.mockRejectedValueOnce(new Error('storage unavailable'));
    expect(await loadFeedCache('news')).toEqual({ status: 'error' });
  });

  it('a corrupt record of one source does not affect the other', async () => {
    await saveFeedCache('apod', APOD, NOW);
    await AsyncStorage.setItem(feedCacheStorageKey('news'), 'not json');
    expect(await loadFeedCache('news')).toEqual({ status: 'invalid' });
    expect(await loadFeedCache('apod')).toEqual({ status: 'found', value: validRecord('apod', APOD) });
  });
});
