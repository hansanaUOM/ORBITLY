import glyphMap from '@react-native-vector-icons/feather/glyphmaps/Feather.json';
import { fireEvent, render, screen, within } from '@testing-library/react-native';

import { Colors, DefaultColorScheme } from '@/constants/theme';
import {
  getRefreshFailedTitle,
  REFRESH_FAILED_MESSAGE,
  RefreshFailedNotice,
} from '@/features/offline/components/refresh-failed-notice';

describe('RefreshFailedNotice', () => {
  it('says the update failed and that saved content is still shown, as one polite alert', async () => {
    await render(<RefreshFailedNotice subject="the news" onRetry={jest.fn()} testID="notice" />);

    expect(getRefreshFailedTitle('the news')).toBe("Couldn't update the news");
    expect(screen.getByText("Couldn't update the news")).toBeOnTheScreen();
    expect(screen.getByText(REFRESH_FAILED_MESSAGE)).toBeOnTheScreen();
    const alert = screen.getByRole('alert', { name: `Couldn't update the news. ${REFRESH_FAILED_MESSAGE}` });
    expect(alert).toHaveProp('accessibilityLiveRegion', 'polite');
  });

  it('has an accessible Retry button that calls onRetry', async () => {
    const onRetry = jest.fn();
    await render(<RefreshFailedNotice subject="the picture of the day" onRetry={onRetry} testID="notice" />);

    const retry = screen.getByRole('button', { name: 'Retry' });
    expect(retry).toHaveProp('accessibilityHint', 'Tries to update the picture of the day again');
    expect(screen.getByTestId('notice-retry')).toBe(retry);
    await fireEvent.press(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('keeps Retry outside the alert group, so screen readers can still focus and activate it', async () => {
    await render(<RefreshFailedNotice subject="the news" onRetry={jest.fn()} testID="notice" />);

    // An `accessible` view is announced as one element; a button nested inside it is unreachable.
    const alert = screen.getByRole('alert');
    expect(within(alert).queryByRole('button')).toBeNull();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeOnTheScreen();
  });

  it('marks the failure with the warning-coloured alert-circle icon, hidden from screen readers', async () => {
    await render(<RefreshFailedNotice subject="the news" onRetry={jest.fn()} />);

    const icon = screen.getByText(String.fromCodePoint(glyphMap['alert-circle']), { includeHiddenElements: true });
    expect(icon).toHaveStyle({ color: Colors[DefaultColorScheme].warning });
    expect(screen.queryByText(String.fromCodePoint(glyphMap['alert-circle']))).toBeNull();
  });
});
