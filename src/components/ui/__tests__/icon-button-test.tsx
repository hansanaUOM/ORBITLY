import glyphMap from '@react-native-vector-icons/feather/glyphmaps/Feather.json';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { IconButton } from '@/components/ui/icon-button';
import { Colors, DefaultColorScheme, TouchTarget } from '@/constants/theme';

const palette = Colors[DefaultColorScheme];

describe('IconButton', () => {
  it('exposes its label on the interactive element and renders the requested icon', async () => {
    await render(<IconButton icon="heart" accessibilityLabel="Add to favourites" onPress={jest.fn()} />);

    const button = screen.getByRole('button', { name: 'Add to favourites' });
    expect(button).toBeOnTheScreen();
    // The real Feather glyph is rendered inside the button.
    expect(button).toHaveTextContent(String.fromCodePoint(glyphMap.heart));
  });

  it('keeps the inner icon decorative so it is not announced separately', async () => {
    await render(
      <IconButton icon="heart" accessibilityLabel="Add to favourites" onPress={jest.fn()} color="primary" />
    );

    // Only one accessible element: the button. No separately announced image.
    expect(screen.queryByRole('image')).toBeNull();
    const glyph = screen.getByText(String.fromCodePoint(glyphMap.heart), { includeHiddenElements: true });
    expect(glyph).toHaveProp('accessibilityElementsHidden', true);
    expect(glyph).toHaveStyle({ color: palette.primary });
  });

  it('has at least a 48 dp touch target, even with a small icon', async () => {
    await render(<IconButton icon="x" size={16} accessibilityLabel="Close" onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Close' })).toHaveStyle({
      minWidth: TouchTarget,
      minHeight: TouchTarget,
    });
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await render(<IconButton icon="x" accessibilityLabel="Close" onPress={onPress} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Close' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress and is announced as disabled when disabled', async () => {
    const onPress = jest.fn();
    await render(<IconButton icon="x" accessibilityLabel="Close" onPress={onPress} disabled />);

    const button = screen.getByRole('button', { name: 'Close' });
    expect(button).toBeDisabled();

    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('is not a toggle by default: no selected state is announced', async () => {
    await render(<IconButton icon="x" accessibilityLabel="Close" onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'Close' }).props.accessibilityState).toEqual({ disabled: false });
  });

  it.each([true, false])('announces selected=%p for a toggle and fills the circle only when selected', async (selected) => {
    await render(<IconButton icon="heart" accessibilityLabel="Favourite" onPress={jest.fn()} selected={selected} />);

    const button = screen.getByRole('button', { name: 'Favourite' });
    expect(button.props.accessibilityState).toEqual({ disabled: false, selected });
    if (selected) {
      expect(button).toHaveStyle({ backgroundColor: palette.primary });
    } else {
      expect(button).not.toHaveStyle({ backgroundColor: palette.primary });
    }
  });

  it('keeps the selected fill even when a backdrop colour is passed', async () => {
    await render(
      <IconButton
        icon="heart"
        accessibilityLabel="Favourite"
        onPress={jest.fn()}
        selected
        style={{ backgroundColor: palette.overlay }}
      />
    );

    expect(screen.getByRole('button', { name: 'Favourite' })).toHaveStyle({ backgroundColor: palette.primary });
  });
});
