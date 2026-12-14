import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Icon, type IconName } from '@/components/ui/icon';
import { Opacity, Radius, TouchTarget, type ThemeColor } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type IconButtonProps = {
  icon: IconName;
  /** Required: icon-only buttons have no visible text, so this is what screen readers announce. */
  accessibilityLabel: string;
  onPress: () => void;
  /** Icon colour from the palette. Defaults to `text`. */
  color?: ThemeColor;
  /** Icon size in dp. The touch area is always at least `TouchTarget` (48 dp). */
  size?: number;
  disabled?: boolean;
  /**
   * For toggle buttons (e.g. favourite): announced as selected and drawn as a filled `primary`
   * circle (pass an icon `color` that contrasts with it, such as `onPrimary`). `undefined` (default)
   * means the button is not a toggle, so no selected state is announced.
   */
  selected?: boolean;
  accessibilityHint?: string;
  /** Layout (margins, positioning), or a backdrop colour for an icon drawn over an image. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

export function IconButton({
  icon,
  accessibilityLabel,
  onPress,
  color = 'text',
  size,
  disabled = false,
  selected,
  accessibilityHint,
  style,
  testID,
}: IconButtonProps) {
  const theme = useTheme();

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={selected === undefined ? { disabled } : { disabled, selected }}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        pressed && { backgroundColor: theme.surfaceElevated },
        style,
        // After `style`: a selected toggle is always the filled circle, whatever backdrop is passed.
        selected && { backgroundColor: theme.primary },
        disabled && styles.disabled,
      ]}>
      {/* Decorative: the Pressable carries the label, so the icon isn't announced twice. */}
      <Icon name={icon} size={size} color={color} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minWidth: TouchTarget,
    minHeight: TouchTarget,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: Opacity.disabled,
  },
});
