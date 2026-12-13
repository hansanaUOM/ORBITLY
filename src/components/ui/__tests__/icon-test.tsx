import glyphMap from '@react-native-vector-icons/feather/glyphmaps/Feather.json';
import { render, screen } from '@testing-library/react-native';

import { DefaultIconSize, Icon, type IconName } from '@/components/ui/icon';
import { Colors, DefaultColorScheme } from '@/constants/theme';

// Uses the real icon package (no mock): it renders a Text element in the Feather font whose
// content is the glyph's character. Decorative icons are hidden from accessibility, so queries
// need `includeHiddenElements`.
const palette = Colors[DefaultColorScheme];
const glyphFor = (name: IconName) => String.fromCodePoint(glyphMap[name]);
const getIcon = (testID: string) => screen.getByTestId(testID, { includeHiddenElements: true });

describe('Icon', () => {
  it('renders the requested Feather glyph using the Feather font', async () => {
    await render(<Icon name="star" testID="icon" />);

    const icon = getIcon('icon');
    expect(icon).toHaveTextContent(glyphFor('star'));
    expect(icon).toHaveStyle({ fontFamily: 'Feather' });
  });

  it('renders a different glyph for a different name', async () => {
    await render(<Icon name="heart" testID="icon" />);

    expect(getIcon('icon')).toHaveTextContent(glyphFor('heart'));
    expect(glyphFor('heart')).not.toBe(glyphFor('star'));
  });

  it('uses the default size (24) and the theme text colour by default', async () => {
    await render(<Icon name="home" testID="icon" />);

    expect(DefaultIconSize).toBe(24);
    expect(getIcon('icon')).toHaveStyle({ fontSize: DefaultIconSize, color: palette.text });
  });

  it('applies an explicit size and semantic palette colour', async () => {
    await render(<Icon name="heart" size={32} color="primary" testID="icon" />);

    expect(getIcon('icon')).toHaveStyle({ fontSize: 32, color: palette.primary });
  });

  it('is hidden from screen readers when no label is given (decorative)', async () => {
    await render(<Icon name="star" testID="icon" />);

    expect(screen.queryByTestId('icon')).toBeNull();
    expect(getIcon('icon')).toHaveProp('accessibilityElementsHidden', true);
  });

  it('is exposed as a labelled image when an accessibility label is given', async () => {
    await render(<Icon name="wifi-off" accessibilityLabel="Offline" />);

    expect(screen.getByRole('image', { name: 'Offline' })).toBeOnTheScreen();
  });
});

// Compile-time check (enforced by `npm run typecheck`): invalid glyph names must be rejected.
// @ts-expect-error — 'not-a-feather-icon' is not a Feather glyph name.
export const invalidIconName: IconName = 'not-a-feather-icon';
