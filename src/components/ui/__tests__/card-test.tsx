import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { Card } from '@/components/ui/card';
import { BorderWidth, Colors, DefaultColorScheme, Radius, Spacing } from '@/constants/theme';

const palette = Colors[DefaultColorScheme];

describe('Card', () => {
  it('renders its children on the theme surface with token radius, outline and padding', async () => {
    await render(
      <Card testID="card">
        <Text>Mars rover update</Text>
      </Card>
    );

    expect(screen.getByText('Mars rover update')).toBeOnTheScreen();
    expect(screen.getByTestId('card')).toHaveStyle({
      backgroundColor: palette.surface,
      borderColor: palette.border,
      borderWidth: BorderWidth.default,
      borderRadius: Radius.md,
      padding: Spacing.three,
      overflow: 'hidden',
    });
  });

  it('can render edge-to-edge content without padding and accepts layout styles', async () => {
    await render(
      <Card testID="card" padded={false} style={{ marginBottom: Spacing.three }}>
        <Text>Image</Text>
      </Card>
    );

    const card = screen.getByTestId('card');
    expect(card).not.toHaveStyle({ padding: Spacing.three });
    expect(card).toHaveStyle({ marginBottom: Spacing.three, backgroundColor: palette.surface });
  });

  it('is not interactive', async () => {
    await render(
      <Card>
        <Text>Static</Text>
      </Card>
    );

    expect(screen.queryByRole('button')).toBeNull();
  });
});
