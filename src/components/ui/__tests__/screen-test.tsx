import { render, screen } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';

import { Screen } from '@/components/ui/screen';
import { Colors, DefaultColorScheme, MaxContentWidth, Spacing } from '@/constants/theme';

const palette = Colors[DefaultColorScheme];
// The content area is the direct parent of the children.
const contentArea = () => screen.getByText('Content').parent;

describe('Screen', () => {
  it('renders its children on the theme background', async () => {
    await render(
      <Screen testID="screen">
        <Text>Content</Text>
      </Screen>
    );

    expect(screen.getByText('Content')).toBeOnTheScreen();
    expect(screen.getByTestId('screen')).toHaveStyle({ flex: 1, backgroundColor: palette.background });
  });

  it('limits content to MaxContentWidth, centred, with standard horizontal padding', async () => {
    await render(
      <Screen>
        <Text>Content</Text>
      </Screen>
    );

    expect(contentArea()).toHaveStyle({
      width: '100%',
      maxWidth: MaxContentWidth,
      alignSelf: 'center',
      paddingHorizontal: Spacing.three,
    });
  });

  it('omits the horizontal padding when padded is false and merges contentStyle', async () => {
    await render(
      <Screen padded={false} contentStyle={{ gap: Spacing.two }}>
        <Text>Content</Text>
      </Screen>
    );

    const content = contentArea();
    expect(content).not.toHaveStyle({ paddingHorizontal: Spacing.three });
    expect(content).toHaveStyle({ maxWidth: MaxContentWidth, gap: Spacing.two });
  });

  it('wraps content in a ScrollView with the same width limits when scrollable', async () => {
    await render(
      <Screen scrollable>
        <Text>Content</Text>
      </Screen>
    );

    const scrollView = contentArea()?.parent;
    expect(scrollView?.type).toBe('RCTScrollView');
    // In Jest, React Native's ScrollView mock keeps `contentContainerStyle` as a prop on the
    // scroll view instead of applying it to the inner view, so assert on the prop.
    expect(StyleSheet.flatten(scrollView?.props.contentContainerStyle)).toMatchObject({
      flexGrow: 1,
      width: '100%',
      maxWidth: MaxContentWidth,
      alignSelf: 'center',
      paddingHorizontal: Spacing.three,
    });
    expect(scrollView).toHaveProp('keyboardShouldPersistTaps', 'handled');
  });

  it('does not use a ScrollView by default (screens with lists render their own FlatList)', async () => {
    await render(
      <Screen>
        <Text>Content</Text>
      </Screen>
    );

    expect(contentArea()?.parent?.type).not.toBe('RCTScrollView');
  });

  it('pads all four safe-area edges by default and accepts a custom edge list', async () => {
    const { rerender } = await render(
      <Screen testID="screen">
        <Text>Content</Text>
      </Screen>
    );
    // The native SafeAreaView receives edges in object form ('additive' = padded, 'off' = ignored).
    expect(screen.getByTestId('screen')).toHaveProp('edges', {
      top: 'additive',
      right: 'additive',
      bottom: 'additive',
      left: 'additive',
    });

    await rerender(
      <Screen testID="screen" edges={['top']}>
        <Text>Content</Text>
      </Screen>
    );
    expect(screen.getByTestId('screen')).toHaveProp('edges', {
      top: 'additive',
      right: 'off',
      bottom: 'off',
      left: 'off',
    });
  });
});
