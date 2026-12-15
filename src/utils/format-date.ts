const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Calendar date only, e.g. NASA APOD `date`: "2026-12-01".
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
// ISO 8601 timestamp, e.g. Spaceflight News `published_at`: "2026-12-12T06:00:24Z".
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
// Fractional seconds beyond milliseconds, e.g. "…:13.028123Z" in Spaceflight News `updated_at`.
const EXTRA_FRACTION_DIGITS = /(\.\d{3})\d+/;

/**
 * Formats an ISO 8601 date (`YYYY-MM-DD`) or timestamp (`YYYY-MM-DDTHH:mm…`) as a short,
 * locale-independent date such as `"12 Dec 2026"`.
 *
 * - Date-only values are treated as calendar dates and are never shifted by the device time zone.
 * - Timestamps are shown as the calendar date in the device's local time zone.
 * - Returns `null` for missing, empty, non-ISO or impossible dates so callers can hide the date.
 */
export function formatDate(value: string | null | undefined): string | null {
  const input = value?.trim();
  if (!input) {
    return null;
  }

  const dateOnly = DATE_ONLY.exec(input);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    // Round-trip through UTC to reject impossible dates such as 2026-02-30.
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
      return null;
    }
    return `${day} ${MONTHS[month - 1]} ${year}`;
  }

  if (!ISO_TIMESTAMP.test(input)) {
    return null;
  }

  // Trim to millisecond precision so parsing doesn't depend on engine support for longer fractions.
  const date = new Date(input.replace(EXTRA_FRACTION_DIGITS, '$1'));
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/**
 * Formats an ISO 8601 timestamp as a short local date and 24-hour time, e.g. `"14 Dec 2026, 10:30"`
 * (device time zone). Returns `null` for anything that isn't a valid timestamp (date-only values
 * included, since they have no time), so callers can fall back to a time-less label.
 */
export function formatDateTime(value: string | null | undefined): string | null {
  const input = value?.trim();
  if (!input || !ISO_TIMESTAMP.test(input)) {
    return null;
  }
  const date = new Date(input.replace(EXTRA_FRACTION_DIGITS, '$1'));
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}, ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
