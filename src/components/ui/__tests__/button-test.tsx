import { fireEvent, render, screen } from '@testing-library/react-native';

import { Button } from '@/components/ui/button';
import { Colors, DefaultColorScheme, Opacity, TouchTarget } from '@/constants/theme';

const palette = Colors[DefaultColorScheme];

describe('Button', () => {
  it('renders its label as an accessible button and calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await render(<Button label="Sign in" onPress={onPress} />);

    const button = screen.getByRole('button', { name: 'Sign in' });
    expect(screen.getByText('Sign in')).toBeOnTheScreen();
    expect(button).toBeEnabled();

    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('has at least a 48 dp touch target', async () => {
    await render(<Button label="Go" onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Go' })).toHaveStyle({
      minHeight: TouchTarget,
      minWidth: TouchTarget,
    });
  });

  it('does not call onPress and is announced as disabled when disabled', async () => {
    const onPress = jest.fn();
    await render(<Button label="Sign in" onPress={onPress} disabled />);

    const button = screen.getByRole('button', { name: 'Sign in' });
    expect(button).toBeDisabled();
    expect(button).toHaveStyle({ opacity: Opacity.disabled });

    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('shows a spinner, reports busy and blocks presses while loading', async () => {
    const onPress = jest.fn();
    await render(<Button label="Sign in" onPress={onPress} loading testID="submit" />);

    const button = screen.getByRole('button', { name: 'Sign in' });
    expect(screen.getByTestId('submit-spinner')).toBeOnTheScreen();
    expect(button).toBeBusy();
    expect(button).toBeDisabled();
    // The label is kept (invisible) so the button doesn't change width.
    expect(screen.getByText('Sign in')).toHaveStyle({ opacity: 0 });

    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('does not show a spinner when not loading', async () => {
    await render(<Button label="Sign in" onPress={jest.fn()} testID="submit" />);

    expect(screen.queryByTestId('submit-spinner')).toBeNull();
    expect(screen.getByRole('button', { name: 'Sign in' })).not.toBeBusy();
  });

  it('uses onPrimary text on a primary background for the primary variant', async () => {
    await render(<Button label="Primary" onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Primary' })).toHaveStyle({
      backgroundColor: palette.primary,
    });
    expect(screen.getByText('Primary')).toHaveStyle({ color: palette.onPrimary });
  });

  it('renders an outlined secondary variant and a transparent ghost variant', async () => {
    await render(
      <>
        <Button label="Secondary" variant="secondary" onPress={jest.fn()} />
        <Button label="Ghost" variant="ghost" onPress={jest.fn()} />
      </>
    );

    expect(screen.getByRole('button', { name: 'Secondary' })).toHaveStyle({
      backgroundColor: 'transparent',
      borderColor: palette.primary,
    });
    expect(screen.getByText('Secondary')).toHaveStyle({ color: palette.primary });

    expect(screen.getByRole('button', { name: 'Ghost' })).toHaveStyle({
      backgroundColor: 'transparent',
      borderColor: 'transparent',
    });
    expect(screen.getByText('Ghost')).toHaveStyle({ color: palette.primary });
  });

  it('lets a long label wrap instead of cutting it off (large system font sizes, narrow phones)', async () => {
    const label = 'Explore discoveries from across the solar system';
    await render(<Button label={label} onPress={jest.fn()} />);

    const text = screen.getByText(label);
    expect(text).not.toHaveProp('numberOfLines');
    expect(text).not.toHaveProp('ellipsizeMode');
    expect(screen.getByRole('button', { name: label })).toBeOnTheScreen();
  });
});
