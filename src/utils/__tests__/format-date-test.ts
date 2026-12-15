import { formatDate, formatDateTime } from '@/utils/format-date';

describe('formatDate', () => {
  describe('date-only values (NASA APOD "date")', () => {
    it('formats a calendar date without a leading zero on the day', () => {
      expect(formatDate('2026-12-01')).toBe('1 Dec 2026');
    });

    it('formats the first and last months correctly', () => {
      expect(formatDate('2025-01-31')).toBe('31 Jan 2025');
      expect(formatDate('1995-06-16')).toBe('16 Jun 1995');
    });

    it('accepts a valid leap day', () => {
      expect(formatDate('2028-02-29')).toBe('29 Feb 2028');
    });

    it('rejects impossible calendar dates instead of rolling them over', () => {
      expect(formatDate('2026-02-29')).toBeNull();
      expect(formatDate('2026-02-30')).toBeNull();
      expect(formatDate('2026-13-01')).toBeNull();
      expect(formatDate('2026-00-10')).toBeNull();
    });
  });

  describe('timestamps (Spaceflight News "published_at" / "updated_at")', () => {
    // Midday UTC keeps the expected local calendar date stable in every time zone
    // from UTC-11 to UTC+11, so these tests don't depend on the machine's time zone.
    it('formats a UTC timestamp', () => {
      expect(formatDate('2026-12-12T12:00:24Z')).toBe('12 Dec 2026');
    });

    it('handles microsecond precision as returned by the API', () => {
      expect(formatDate('2026-12-12T12:10:13.028123Z')).toBe('12 Dec 2026');
    });

    it('handles timestamps with an explicit offset', () => {
      expect(formatDate('2026-07-04T12:00:00+00:00')).toBe('4 Jul 2026');
    });

    it('trims surrounding whitespace', () => {
      expect(formatDate('  2026-12-12T12:00:00Z  ')).toBe('12 Dec 2026');
    });
  });

  describe('missing or invalid input', () => {
    it.each([undefined, null, '', '   '])('returns null for %p', (value) => {
      expect(formatDate(value)).toBeNull();
    });

    it.each(['not a date', '12/12/2026', '2026', '2026-12', '20261212', '2026-12-12T99:99:00Z'])(
      'returns null for non-ISO or unparseable value %p',
      (value) => {
        expect(formatDate(value)).toBeNull();
      }
    );
  });
});

describe('formatDateTime (T33 "Last updated")', () => {
  // Expected values are built from the same instant in the device's local time zone, so the test
  // holds in any time zone.
  const local = (iso: string) => {
    const date = new Date(iso);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
  };

  it('formats a saved timestamp as a local date and 24-hour time', () => {
    expect(formatDateTime('2026-12-13T08:15:00.000Z')).toBe(local('2026-12-13T08:15:00.000Z'));
    expect(formatDateTime('2026-12-13T08:15:00.000Z')).toMatch(/^\d{1,2} Dec 2026, \d{2}:\d{2}$/);
  });

  it('pads hours and minutes', () => {
    const value = new Date(2026, 0, 5, 7, 4).toISOString(); // 07:04 local
    expect(formatDateTime(value)).toBe('5 Jan 2026, 07:04');
  });

  it('accepts more than millisecond precision', () => {
    expect(formatDateTime('2026-12-13T17:20:18.773837Z')).toBe(local('2026-12-13T17:20:18.773Z'));
  });

  it.each([null, undefined, '', '   ', '2026-12-13', 'yesterday', '2026-13-45T99:99:00Z', 'Not a date'])(
    'returns null for %p (no time to show)',
    (value) => {
      expect(formatDateTime(value)).toBeNull();
    }
  );
});
