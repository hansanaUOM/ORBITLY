import { parseDiscoveryId } from '@/features/discovery/discovery-id';
import {
  isImageFileUrl,
  normalizeApod,
  normalizeApodResponse,
  normalizeNewsArticle,
  normalizeNewsArticles,
  toPlainText,
} from '@/features/discovery/normalizers';
import type { DiscoveryItem } from '@/features/discovery/types';

import {
  apodImageCurrent,
  apodLegacyCount,
  apodVideoCurrent,
  newsArticlesPage,
} from '@/features/discovery/__fixtures__/api-responses';

const [article, secondArticle] = newsArticlesPage.results;
const [legacyGalaxyWars] = apodLegacyCount;

/** The current api.nasa.gov pass-through rewrites `url = hdurl` (nasa/apod-api commit 9f9e4f5). */
const viaPassThrough = <T extends { hdurl: string }>(entry: T) => ({ ...entry, url: entry.hdurl, service_version: 'v1' });

/** The documented legacy video shape (README field list): `url` is an embed URL, no `hdurl`. */
const legacyVideo = {
  date: '2014-05-14',
  explanation: 'A time-lapse video.',
  media_type: 'video',
  service_version: 'v1',
  title: 'Legacy Video',
  url: 'https://www.youtube.com/embed/abc123?rel=0',
};

/** Every DiscoveryItem invariant the UI relies on. */
function expectWellFormed(item: DiscoveryItem) {
  expect(parseDiscoveryId(item.id)).toEqual({ source: item.source, sourceId: item.sourceId });
  expect(item.title.trim()).toBe(item.title);
  expect(item.title.length).toBeGreaterThan(0);
  expect(item.summary).not.toMatch(/<[a-z/][^>]*>/i); // no HTML
  expect(item.title).not.toMatch(/<[a-z/][^>]*>/i);
  if (item.imageUrl !== null) {
    expect(item.imageUrl).toMatch(/^https:\/\//);
  }
  if (item.credit !== undefined) {
    expect(item.credit.length).toBeGreaterThan(0);
    expect(item.credit).not.toMatch(/<[a-z/][^>]*>/i);
  }
}

// --- Spaceflight News ------------------------------------------------------------------------------

describe('normalizeNewsArticle', () => {
  it('maps a real Spaceflight News article', () => {
    expect(normalizeNewsArticle(article)).toEqual({
      id: 'news-41423',
      source: 'news',
      sourceId: '41423',
      title: 'What’s Happening in Space Policy December 13-19, 2026',
      summary:
        'Here is SpacePolicyOnline.com’s list of space policy events for the week of December 13-19, 2026 and any insight we can offer about them. The House and Senate are in session […]',
      imageUrl: 'https://spacepolicyonline.com/wp-content/uploads/2025/11/Mike-Johnson-official-photo-200x300.jpg',
      mediaType: 'article',
      publishedAt: '2026-12-13T17:08:30Z',
      sourceName: 'SpacePolicyOnline.com',
      externalUrl: 'https://spacepolicyonline.com/news/whats-happening-in-space-policy-december-13-19-2026/',
      credit: 'Marcia Smith',
    });
  });

  it.each([
    ['missing', undefined],
    ['null', null],
    ['empty', ''],
    ['not a URL', 'image.jpg'],
    ['insecure http', 'http://example.com/image.jpg'],
    ['a javascript: URL', 'javascript:alert(1)'],
    ['a number', 42],
  ])('uses imageUrl: null when image_url is %s', (_name, image_url) => {
    const item = normalizeNewsArticle({ ...article, image_url });
    expect(item?.imageUrl).toBeNull();
    expect(item?.title).toBe(article.title); // the article is still kept
  });

  it.each([
    ['missing', undefined],
    ['null', null],
    ['empty', ''],
    ['whitespace only', ' \n\t '],
    ['markup only', '<p> </p>'],
    ['a number', 12345],
    ['an object', { text: 'Title' }],
  ])('rejects an article whose title is %s', (_name, title) => {
    expect(normalizeNewsArticle({ ...article, title })).toBeNull();
  });

  it.each([
    ['missing', undefined],
    ['a string', '41423'],
    ['zero', 0],
    ['negative', -5],
    ['fractional', 1.5],
    ['NaN', Number.NaN],
    ['unsafe', 2 ** 60],
  ])('rejects an article whose id is %s', (_name, id) => {
    expect(normalizeNewsArticle({ ...article, id })).toBeNull();
  });

  it('applies safe fallbacks for missing optional fields', () => {
    expect(normalizeNewsArticle({ id: 7, title: '  Starship   flight  ' })).toEqual({
      id: 'news-7',
      source: 'news',
      sourceId: '7',
      title: 'Starship flight',
      summary: '',
      imageUrl: null,
      mediaType: 'article',
      publishedAt: null,
      sourceName: 'Spaceflight News',
      externalUrl: null,
    });
  });

  it('handles odd optional values without throwing', () => {
    const item = normalizeNewsArticle({
      ...article,
      summary: null,
      published_at: 'yesterday',
      news_site: 42,
      url: 'ftp://example.com/x',
      authors: [{ name: '  ' }, null, 'Ann', { name: 'Neil Armstrong' }, { socials: {} }],
    });
    expect(item).toMatchObject({ summary: '', publishedAt: null, sourceName: 'Spaceflight News', externalUrl: null });
    expect(item?.credit).toBe('Neil Armstrong');
  });

  it('omits credit when the article has no named authors', () => {
    expect(normalizeNewsArticle({ ...article, authors: [] })).not.toHaveProperty('credit');
    expect(normalizeNewsArticle({ ...article, authors: 'nobody' })).not.toHaveProperty('credit');
  });

  it('converts HTML entities and tags in text to plain text', () => {
    const item = normalizeNewsArticle({ ...article, title: 'Ariane&nbsp;6 &amp; <em>Vega</em>', summary: 'A &#8220;test&#8221;' });
    expect(item?.title).toBe('Ariane 6 & Vega');
    expect(item?.summary).toBe('A “test”');
  });
});

describe('normalizeNewsArticles', () => {
  it('maps a real /articles/ page', () => {
    const items = normalizeNewsArticles(newsArticlesPage.results);
    expect(items.map((item) => item.id)).toEqual(['news-41423', 'news-41422']);
    items.forEach(expectWellFormed);
  });

  it('skips invalid entries, keeps valid ones and removes duplicates', () => {
    const items = normalizeNewsArticles([article, null, { ...secondArticle, title: '' }, 'junk', article, secondArticle]);
    expect(items.map((item) => item.id)).toEqual(['news-41423', 'news-41422']);
  });

  it.each([undefined, null, {}, 'results', 42, newsArticlesPage])('returns [] for a non-array (%p)', (value) => {
    expect(normalizeNewsArticles(value)).toEqual([]);
  });
});

// --- NASA APOD -------------------------------------------------------------------------------------

describe('normalizeApod — current format (since 2026-09-10)', () => {
  it('maps a real image entry: hdurl as the image, permalink as the page, HTML turned into text', () => {
    const item = normalizeApod(apodImageCurrent);

    expect(item).toMatchObject({
      id: 'apod-2026-12-13',
      source: 'apod',
      sourceId: '2026-12-13',
      title: 'Geminid Meteors over MAGIC Telescopes',
      imageUrl: apodImageCurrent.hdurl,
      mediaType: 'image',
      publishedAt: '2026-12-13',
      sourceName: 'NASA APOD',
      externalUrl: apodImageCurrent.permalink,
      credit: 'Marcin Rosadziński',
    });
    // The raw `url` is the web page (= permalink), not an image.
    expect(item?.imageUrl).not.toBe(apodImageCurrent.url);
    expect(item?.summary.startsWith("What's crashing into Earth's atmosphere?")).toBe(true);
    expect(item?.summary).not.toContain('Explanation:');
    expectWellFormed(item as DiscoveryItem);
  });

  it('handles the api.nasa.gov pass-through, where url is rewritten to hdurl', () => {
    expect(normalizeApod(viaPassThrough(apodImageCurrent))?.imageUrl).toBe(apodImageCurrent.hdurl);
  });

  it('maps a real video entry: the still frame is the image, never the page URL', () => {
    const item = normalizeApod(apodVideoCurrent);

    expect(item).toMatchObject({
      id: 'apod-2026-12-06',
      mediaType: 'video',
      imageUrl: apodVideoCurrent.hdurl, // …_first_frame.jpg
      externalUrl: apodVideoCurrent.permalink,
      credit: 'NASA, JHUAPL, Naval Research Lab, Parker Solar Probe; Processing: Avi Solomon',
    });
    expect(item?.imageUrl).not.toBe(apodVideoCurrent.url);
    expectWellFormed(item as DiscoveryItem);
  });

  it('treats other media types (e.g. iframe) as "other" and only accepts an image file as the picture', () => {
    expect(normalizeApod({ ...apodImageCurrent, media_type: 'iframe' })).toMatchObject({
      mediaType: 'other',
      imageUrl: apodImageCurrent.hdurl,
    });
    expect(
      normalizeApod({ ...apodImageCurrent, media_type: 'iframe', hdurl: 'https://example.com/embed/x' })?.imageUrl
    ).toBeNull();
  });
});

describe('normalizeApod — legacy format', () => {
  it('maps a real legacy entry: standard-size url as the image, classic APOD page link', () => {
    expect(normalizeApod(legacyGalaxyWars)).toEqual({
      id: 'apod-2006-04-15',
      source: 'apod',
      sourceId: '2006-04-15',
      title: 'Galaxy Wars: M81 versus M82',
      summary: expect.stringMatching(/^In this stunning cosmic vista, galaxy M81/),
      imageUrl: 'https://apod.nasa.gov/apod/image/0604/M81_M82_schedler_c25.jpg',
      mediaType: 'image',
      publishedAt: '2006-04-15',
      sourceName: 'NASA APOD',
      externalUrl: 'https://apod.nasa.gov/apod/ap060415.html',
      credit: 'Panther Observatory',
    });
  });

  it('omits credit for public-domain entries (no copyright field)', () => {
    const publicDomain = apodLegacyCount.find((entry) => entry.date === '2013-07-22');
    expect(normalizeApod(publicDomain)).not.toHaveProperty('credit');
  });

  it('cleans the real stray "Credit:" suffix from a legacy title', () => {
    const messy = apodLegacyCount.find((entry) => entry.date === '1997-01-21');
    expect(messy?.title).toBe('Journey to the Center of the Galaxy \r\nCredit:');
    expect(normalizeApod(messy)?.title).toBe('Journey to the Center of the Galaxy');
  });

  it('never uses a video embed URL as the image', () => {
    const item = normalizeApod(legacyVideo);
    expect(item).toMatchObject({ mediaType: 'video', imageUrl: null, externalUrl: 'https://apod.nasa.gov/apod/ap140514.html' });
  });

  it('uses a legacy video thumbnail when one was provided', () => {
    const thumbnail = 'https://img.youtube.com/vi/abc123/0.jpg';
    expect(normalizeApod({ ...legacyVideo, thumbnail_url: thumbnail })?.imageUrl).toBe(thumbnail);
  });

  it('falls back to hdurl for an image whose url is not an image file', () => {
    expect(
      normalizeApod({ ...legacyGalaxyWars, url: 'https://apod.nasa.gov/apod/ap060415.html' })?.imageUrl
    ).toBe(legacyGalaxyWars.hdurl);
  });
});

describe('normalizeApod — missing and invalid data', () => {
  it.each([
    ['missing', undefined],
    ['empty', ''],
    ['whitespace', '   '],
    ['only a "Credit:" label', 'Credit:'],
    ['a number', 7],
  ])('rejects an entry whose title is %s', (_name, title) => {
    expect(normalizeApod({ ...apodImageCurrent, title })).toBeNull();
  });

  it.each([
    ['missing', undefined],
    ['impossible', '2026-02-30'],
    ['before the first APOD', '1990-01-01'],
    ['a date-time', '2026-12-13T00:00:00Z'],
    ['a number', 20261213],
  ])('rejects an entry whose date is %s', (_name, date) => {
    expect(normalizeApod({ ...apodImageCurrent, date })).toBeNull();
  });

  it('uses imageUrl: null for an image without any usable URL', () => {
    expect(normalizeApod({ ...apodImageCurrent, url: undefined, hdurl: undefined })?.imageUrl).toBeNull();
    expect(normalizeApod({ ...apodImageCurrent, url: 'http://x/a.jpg', hdurl: 'not a url' })?.imageUrl).toBeNull();
  });

  it('applies safe fallbacks for missing optional fields', () => {
    expect(normalizeApod({ date: '2026-12-13', title: 'Minimal' })).toEqual({
      id: 'apod-2026-12-13',
      source: 'apod',
      sourceId: '2026-12-13',
      title: 'Minimal',
      summary: '',
      imageUrl: null,
      mediaType: 'other',
      publishedAt: '2026-12-13',
      sourceName: 'NASA APOD',
      externalUrl: 'https://apod.nasa.gov/apod/ap261213.html',
    });
  });
});

describe('normalizeApodResponse', () => {
  it('accepts a single entry or an array (count / date range / raw feed)', () => {
    expect(normalizeApodResponse(apodImageCurrent).map((item) => item.id)).toEqual(['apod-2026-12-13']);
    const items = normalizeApodResponse(apodLegacyCount);
    expect(items).toHaveLength(5);
    items.forEach(expectWellFormed);
  });

  it('skips invalid entries and duplicate dates', () => {
    const items = normalizeApodResponse([apodImageCurrent, { title: 'no date' }, null, apodImageCurrent, apodVideoCurrent]);
    expect(items.map((item) => item.id)).toEqual(['apod-2026-12-13', 'apod-2026-12-06']);
  });

  it.each([undefined, null, 'error', 503, [], { code: 503, msg: 'upstream connect error' }])(
    'returns [] for an error or empty response (%p)',
    (value) => {
      expect(normalizeApodResponse(value)).toEqual([]);
    }
  );
});

describe('robustness', () => {
  const junk: unknown[] = [
    undefined,
    null,
    true,
    0,
    'string',
    [],
    [null],
    {},
    { id: {}, title: [] },
    { date: { toString: () => '2026-12-13' }, title: 'x' },
    Object.create(null),
    { title: 'x', id: 1, authors: [{ name: { first: 'A' } }], summary: { html: '<b>x</b>' } },
  ];

  it.each(junk.map((value) => [value]))('never throws on malformed input (%p)', (value) => {
    expect(() => normalizeNewsArticle(value)).not.toThrow();
    expect(() => normalizeNewsArticles(value)).not.toThrow();
    expect(() => normalizeApod(value)).not.toThrow();
    expect(() => normalizeApodResponse(value)).not.toThrow();
  });
});

describe('helpers', () => {
  it('toPlainText strips tags, decodes entities and tidies spacing', () => {
    expect(toPlainText('<b> Image Credit: </b> <a href="x">NASA</a> , <a>ESA</a> ; Ann &amp; Bob')).toBe(
      'Image Credit: NASA, ESA; Ann & Bob'
    );
    expect(toPlainText('&lt;script&gt;alert(1)&lt;/script&gt;')).toBe('<script>alert(1)</script>'); // shown as text
    expect(toPlainText('&#x1F680; &#128640; &bogus; &#0; &#xFFFFFFF;')).toBe('🚀 🚀 &bogus; &#0; &#xFFFFFFF;');
    expect(toPlainText(undefined)).toBe('');
  });

  it('isImageFileUrl accepts only HTTPS URLs whose path is an image file', () => {
    expect(isImageFileUrl(apodImageCurrent.hdurl)).toBe(true);
    expect(isImageFileUrl('https://assets.example.com/a.JPG?w=3919&h=3745')).toBe(true);
    expect(isImageFileUrl('https://www.youtube.com/embed/abc123?rel=0')).toBe(false);
    expect(isImageFileUrl(apodImageCurrent.permalink)).toBe(false);
    expect(isImageFileUrl('http://apod.nasa.gov/a.jpg')).toBe(false);
    expect(isImageFileUrl('https://example.com/x?file=a.jpg')).toBe(false);
  });
});
