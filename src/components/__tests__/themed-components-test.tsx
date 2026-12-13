import { render, screen } from '@testing-library/react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
// Importing the theme also loads `@/global.css`, which must be stubbed by the Jest CSS mapper.
import { Colors, DefaultColorScheme, Typography } from '@/constants/theme';

const palette = Colors[DefaultColorScheme];

describe('theme', () => {
  it('uses the dark deep-space palette by default (D8)', () => {
    expect(DefaultColorScheme).toBe('dark');
    expect(palette.background).toBe('#0B0D17');
  });

  it('defines the same semantic colour keys in the dark and light palettes', () => {
    expect(Object.keys(Colors.light).sort()).toEqual(Object.keys(Colors.dark).sort());
  });
});

describe('ThemedText', () => {
  it('renders its text with body typography and the primary text colour by default', async () => {
    await render(<ThemedText>Explore Beyond the Ordinary.</ThemedText>);

    const text = screen.getByText('Explore Beyond the Ordinary.');
    expect(text).toBeOnTheScreen();
    expect(text).toHaveStyle({ ...Typography.body, color: palette.text });
  });

  it('applies the requested typography role and palette colour', async () => {
    await render(
      <ThemedText type="display" themeColor="textSecondary">
        Orbitly
      </ThemedText>
    );

    expect(screen.getByText('Orbitly')).toHaveStyle({
      ...Typography.display,
      color: palette.textSecondary,
    });
  });

  it('lets an explicit style override the theme defaults', async () => {
    await render(<ThemedText style={{ textAlign: 'center' }}>Centred</ThemedText>);

    expect(screen.getByText('Centred')).toHaveStyle({ textAlign: 'center', color: palette.text });
  });
});

describe('ThemedView', () => {
  it('renders its children on the background colour by default', async () => {
    await render(
      <ThemedView testID="screen">
        <ThemedText>Inside</ThemedText>
      </ThemedView>
    );

    expect(screen.getByText('Inside')).toBeOnTheScreen();
    expect(screen.getByTestId('screen')).toHaveStyle({ backgroundColor: palette.background });
  });

  it('uses the requested surface colour', async () => {
    await render(<ThemedView testID="card" type="surface" />);

    expect(screen.getByTestId('card')).toHaveStyle({ backgroundColor: palette.surface });
  });
});
