import glyphMap from '@react-native-vector-icons/feather/glyphmaps/Feather.json';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { EmptyState, ErrorState, LoadingState } from '@/components/ui/state-views';
import { Colors, DefaultColorScheme } from '@/constants/theme';

const palette = Colors[DefaultColorScheme];
const glyph = (name: keyof typeof glyphMap) =>
  screen.getByText(String.fromCodePoint(glyphMap[name]), { includeHiddenElements: true });

describe('LoadingState', () => {
  it('renders an activity indicator announced as a busy progress indicator', async () => {
    await render(<LoadingState testID="loading" />);

    const loading = screen.getByRole('progressbar', { name: 'Loading' });
    expect(loading).toBeBusy();
    expect(screen.getByTestId('loading')).toBe(loading);
    // The spinner is a large ActivityIndicator in the theme's primary colour.
    const spinner = screen.getByTestId('loading-spinner', { includeHiddenElements: true });
    expect(spinner).toHaveProp('size', 'large');
    expect(spinner).toHaveProp('color', palette.primary);
  });

  it('displays the supplied message and uses it as the accessible name', async () => {
    await render(<LoadingState message="Loading space news…" />);

    expect(screen.getByText('Loading space news…')).toBeOnTheScreen();
    expect(screen.getByRole('progressbar', { name: 'Loading space news…' })).toBeOnTheScreen();
  });
});

describe('ErrorState', () => {
  it('displays the title, message and a Retry button', async () => {
    await render(<ErrorState message="Check your connection and try again." onRetry={jest.fn()} />);

    expect(screen.getByText('Something went wrong')).toBeOnTheScreen();
    expect(screen.getByText('Check your connection and try again.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeEnabled();
    expect(glyph('alert-triangle')).toHaveStyle({ color: palette.danger });
  });

  it('announces the error to screen readers as an alert', async () => {
    await render(<ErrorState message="News could not be loaded." onRetry={jest.fn()} />);

    expect(screen.getByRole('alert')).toHaveTextContent(/News could not be loaded\./);
  });

  it('calls onRetry exactly once when Retry is pressed', async () => {
    const onRetry = jest.fn();
    await render(<ErrorState message="Request timed out." onRetry={onRetry} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('supports a custom title and retry label', async () => {
    const onRetry = jest.fn();
    await render(
      <ErrorState title="Offline" message="No saved news yet." retryLabel="Try again" onRetry={onRetry} />
    );

    expect(screen.getByText('Offline')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('EmptyState', () => {
  it('displays its icon, title and message', async () => {
    await render(
      <EmptyState icon="heart" title="No favourites yet" message="Tap the heart on a discovery to save it." />
    );

    expect(glyph('heart')).toHaveStyle({ color: palette.textMuted });
    expect(screen.getByText('No favourites yet')).toBeOnTheScreen();
    expect(screen.getByText('Tap the heart on a discovery to save it.')).toBeOnTheScreen();
  });

  it('does not render a button when no action is supplied', async () => {
    await render(<EmptyState icon="inbox" title="Nothing here" />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('renders the optional action and calls it when pressed', async () => {
    const onPress = jest.fn();
    await render(
      <EmptyState icon="heart" title="No favourites yet" action={{ label: 'Explore discoveries', onPress }} />
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Explore discoveries' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
