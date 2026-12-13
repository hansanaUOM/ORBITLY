import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ScreenProps = {
  children: ReactNode;
  /**
   * Wrap the content in a ScrollView (forms, details pages). Leave `false` for screens that render
   * their own FlatList, so lists aren't nested inside a ScrollView. Defaults to `false`.
   */
  scrollable?: boolean;
  /**
   * Safe-area edges to pad. Defaults to all four. Drop `'top'` when a navigation header is shown and
   * `'bottom'` on tab screens (the header / tab bar already handle those insets).
   */
  edges?: readonly Edge[];
  /** Apply the standard horizontal padding (`Spacing.three`). Defaults to `true`. */
  padded?: boolean;
  /** Extra layout styles for the content area (gap, alignment…). Colours come from the theme. */
  contentStyle?: StyleProp<ViewStyle>;
  /**
   * Keep focused inputs and buttons above the on-screen keyboard (forms). Wraps the content in a
   * `KeyboardAvoidingView` with `behavior="padding"` on both platforms — Expo SDK 58 guidance, as
   * Android apps are edge-to-edge and the window no longer resizes for the keyboard. Use with
   * `scrollable` so content can scroll when space is short. No offset: use only on header-less
   * screens (a header would need `useHeaderHeight()` as `keyboardVerticalOffset`). Default `false`.
   */
  avoidKeyboard?: boolean;
  testID?: string;
};

const ALL_EDGES: readonly Edge[] = ['top', 'right', 'bottom', 'left'];

/**
 * Root container for every screen: themed background, safe-area insets, and content limited to
 * `MaxContentWidth` and centred on wide screens (tablets).
 */
export function Screen({
  children,
  scrollable = false,
  edges = ALL_EDGES,
  padded = true,
  contentStyle,
  avoidKeyboard = false,
  testID,
}: ScreenProps) {
  const theme = useTheme();
  const padding = padded && styles.padded;

  // The scroll content container must NOT use `flex: 1` (= grow 1, shrink 1, basis 0): that pins it
  // to the ScrollView's visible height, so taller content overflows and can't be scrolled to (the
  // T14a Register bug). `flexGrow: 1` fills short content (centring still works) and lets long
  // content extend the scrollable area.
  const content = scrollable ? (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[styles.scrollContent, padding, contentStyle]}
      keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, padding, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView edges={edges} style={[styles.root, { backgroundColor: theme.background }]} testID={testID}>
      {avoidKeyboard ? (
        <KeyboardAvoidingView behavior="padding" style={styles.root}>
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  /** Non-scrolling content: fills the screen. */
  content: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  /** Scrolling content: at least the screen's height, and free to grow taller. No `flex: 1`. */
  scrollContent: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  padded: {
    paddingHorizontal: Spacing.three,
  },
});
