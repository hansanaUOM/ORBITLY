import { render, screen } from '@testing-library/react-native';

import { getLastUpdatedText, LastUpdatedNotice } from '@/features/offline/components/last-updated-notice';
import { formatDateTime } from '@/utils/format-date';

const SAVED_AT = '2026-12-13T08:15:00.000Z';

describe('LastUpdatedNotice', () => {
  it('says the content is saved and when it was last updated (local time, not the raw ISO string)', async () => {
    await render(<LastUpdatedNotice subject="news" savedAt={SAVED_AT} testID="notice" />);

    const text = `Saved news · Last updated ${formatDateTime(SAVED_AT)}`;
    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(screen.getByTestId('notice')).toHaveProp('accessibilityLabel', text);
    expect(screen.queryByText(new RegExp(SAVED_AT))).toBeNull();
  });

  it.each([null, 'not a timestamp'])('falls back safely when the time is unavailable (%p)', (savedAt) => {
    expect(getLastUpdatedText('picture', savedAt)).toBe('Saved picture · Last updated time unknown');
  });
});
