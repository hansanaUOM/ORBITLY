import { buildDiscoveryId, isCalendarDate, parseDiscoveryId } from '@/features/discovery/discovery-id';

describe('buildDiscoveryId / parseDiscoveryId', () => {
  it.each([
    ['news', '41423', 'news-41423'],
    ['news', '1', 'news-1'],
    ['apod', '2026-12-13', 'apod-2026-12-13'],
    ['apod', '1995-06-16', 'apod-1995-06-16'], // the first APOD
    ['apod', '2024-02-29', 'apod-2024-02-29'], // leap day
  ] as const)('round-trips %s %s ⇄ %s', (source, sourceId, id) => {
    expect(buildDiscoveryId(source, sourceId)).toBe(id);
    expect(parseDiscoveryId(id)).toEqual({ source, sourceId });
  });

  it('keeps the sources apart when their own IDs look alike', () => {
    // An APOD date and a news ID can never collide: the prefix differs and each is validated.
    expect(buildDiscoveryId('news', '20261213')).not.toBe(buildDiscoveryId('apod', '2026-12-13'));
    expect(parseDiscoveryId('news-20261213')).toEqual({ source: 'news', sourceId: '20261213' });
    expect(parseDiscoveryId('apod-20261213')).toBeNull(); // not a date
    expect(parseDiscoveryId('news-2026-12-13')).toBeNull(); // not an article number
  });

  it.each([
    ['', 'empty'],
    ['news', 'no separator'],
    ['news-', 'no source ID'],
    ['-41423', 'no source'],
    ['blog-41423', 'unknown source'],
    ['blog-2026-12-13', 'unknown source with a valid date'],
    ['image-2026-12-13', 'another unknown source with a valid date'],
    ['NEWS-41423', 'wrong case'],
    ['APOD-2026-12-13', 'wrong case with a valid date'],
    [' news-41423', 'leading space'],
    ['news-41423 ', 'trailing space'],
    ['news-041423', 'leading zero'],
    ['news-0', 'zero'],
    ['news--5', 'negative'],
    ['news-4.5', 'decimal'],
    ['news-1e5', 'exponent'],
    ['news-99999999999999999', 'beyond safe integer'],
    ['news-41423/../x', 'path characters'],
    ['apod-2026-13-01', 'month 13'],
    ['apod-2026-02-30', 'impossible day'],
    ['apod-2025-02-29', 'not a leap year'],
    ['apod-1995-06-15', 'before the first APOD'],
    ['apod-26-12-13', 'two-digit year'],
    ['apod-2026-12-13-extra', 'extra text'],
  ])('rejects %p (%s)', (id) => {
    expect(parseDiscoveryId(id)).toBeNull();
  });

  it.each([undefined, null, 41423, ['news-1'], { id: 'news-1' }])('rejects the non-string %p', (id) => {
    expect(parseDiscoveryId(id)).toBeNull();
  });

  it('refuses to build an ID from an invalid source ID', () => {
    expect(() => buildDiscoveryId('news', 'abc')).toThrow('Invalid news source ID.');
    expect(() => buildDiscoveryId('apod', '2026-02-30')).toThrow('Invalid apod source ID.');
  });
});

describe('isCalendarDate', () => {
  it('accepts only real YYYY-MM-DD dates', () => {
    expect(isCalendarDate('2026-12-13')).toBe(true);
    expect(isCalendarDate('2024-02-29')).toBe(true);
    expect(isCalendarDate('2026-04-31')).toBe(false);
    expect(isCalendarDate('2026-12-13T00:00:00Z')).toBe(false);
    expect(isCalendarDate('13-12-2026')).toBe(false);
  });
});
