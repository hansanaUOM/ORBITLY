import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  BorderWidth,
  Opacity,
  Radius,
  Spacing,
  TouchTarget,
  Typography,
  type ThemeColor,
} from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  /** `primary` (filled), `secondary` (outlined) or `ghost` (text only). Defaults to `primary`. */
  variant?: ButtonVariant;
  /** Disabled buttons can't be pressed and are announced as disabled. */
  disabled?: boolean;
  /** Shows a spinner instead of the label and blocks presses (e.g. while a request is pending). */
  loading?: boolean;
  accessibilityHint?: string;
  /** Layout only (margins, alignment, width). Colours come from `variant`. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

// Contrast (dark palette): onPrimary on primary 5.94:1; primary on background 5.94:1 (text and
// the secondary outline both exceed the 4.5:1 / 3:1 minimums).
const VARIANT_COLORS: Record<
  ButtonVariant,
  { background: ThemeColor | null; content: ThemeColor; outline: ThemeColor | null }
> = {
  primary: { background: 'primary', content: 'onPrimary', outline: null },
  secondary: { background: null, content: 'primary', outline: 'primary' },
  ghost: { background: null, content: 'primary', outline: null },
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityHint,
  style,
  testID,
}: ButtonProps) {
  const theme = useTheme();
  const colors = VARIANT_COLORS[variant];
  const contentColor = theme[colors.content];
  const isInactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isInactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isInactive, busy: loading }}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: colors.background ? theme[colors.background] : 'transparent',
          borderColor: colors.outline ? theme[colors.outline] : 'transparent',
        },
        pressed && (variant === 'primary' ? styles.pressedFilled : { backgroundColor: theme.surfaceElevated }),
        disabled && styles.disabled,
        style,
      ]}>
      {/* The label stays in the layout while loading so the button keeps its width. */}
      {/* Wraps instead of truncating, so long labels stay readable at large system font sizes. */}
      <Text style={[styles.label, { color: contentColor }, loading && styles.hidden]}>{label}</Text>
      {loading && (
        <View style={styles.spinner}>
          <ActivityIndicator color={contentColor} testID={testID ? `${testID}-spinner` : undefined} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TouchTarget,
    minWidth: TouchTarget,
    paddingHorizontal: Spacing.four,
    borderRadius: Radius.md,
    borderWidth: BorderWidth.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    ...Typography.label,
    textAlign: 'center',
  },
  hidden: {
    opacity: 0,
  },
  spinner: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressedFilled: {
    opacity: Opacity.pressed,
  },
  disabled: {
    opacity: Opacity.disabled,
  },
});
