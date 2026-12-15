import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { IconButton } from '@/components/ui/icon-button';
import {
  BorderWidth,
  Opacity,
  Radius,
  Spacing,
  TouchTarget,
  Typography,
} from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type TextFieldProps = Omit<
  TextInputProps,
  'style' | 'secureTextEntry' | 'placeholderTextColor' | 'accessibilityLabel'
> & {
  /** Visible label; also used as the input's accessibility label. */
  label: string;
  /** Error message shown below the input. When set, the outline turns red and the error is read out. */
  error?: string;
  /** Password-style field: hides the text and shows a show/hide toggle. */
  secure?: boolean;
  /** Layout only (margins, width) for the whole field. */
  containerStyle?: StyleProp<ViewStyle>;
};

/**
 * Labelled text input. Pass `value` + `onChangeText` for a controlled field, or `defaultValue`
 * for an uncontrolled one; all other TextInput props (keyboardType, autoComplete…) pass through.
 */
export function TextField({
  label,
  error,
  secure = false,
  containerStyle,
  editable = true,
  onFocus,
  onBlur,
  accessibilityHint,
  testID,
  ...inputProps
}: TextFieldProps) {
  const theme = useTheme();
  const [isFocused, setIsFocused] = useState(false);
  const [isTextHidden, setIsTextHidden] = useState(true);

  const hasError = Boolean(error);

  // Android reads a new error through the error text's live region; iOS has no live regions, so
  // announce it once per new message. Queued, so several field errors from one submit are all read.
  useEffect(() => {
    if (Platform.OS === 'ios' && error) {
      AccessibilityInfo.announceForAccessibilityWithOptions(`${label}: ${error}`, { queue: true });
    }
  }, [error, label]);
  // Outline contrast vs. the screen background (dark): textMuted 6.70:1, primary 5.94:1,
  // danger 7.00:1 — all above the 3:1 minimum. The `border` token (1.63:1) is not used here.
  const outlineColor = hasError ? theme.danger : isFocused ? theme.primary : theme.textMuted;
  const outlineWidth = hasError || isFocused ? BorderWidth.focused : BorderWidth.default;

  return (
    <View style={containerStyle}>
      {/* Hidden from screen readers: the input itself carries the label. */}
      <Text
        style={[styles.label, { color: theme.textSecondary }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {label}
      </Text>

      <View
        style={[
          styles.field,
          {
            backgroundColor: theme.surface,
            borderColor: outlineColor,
            borderWidth: outlineWidth,
            // Keep the content position stable when the outline gets thicker.
            paddingLeft: Spacing.three - (outlineWidth - BorderWidth.default),
          },
          !editable && styles.disabled,
        ]}>
        <TextInput
          {...inputProps}
          testID={testID}
          editable={editable}
          secureTextEntry={secure && isTextHidden}
          placeholderTextColor={theme.textMuted}
          selectionColor={theme.primary}
          cursorColor={theme.primary}
          accessibilityLabel={label}
          accessibilityHint={error ?? accessibilityHint}
          accessibilityState={{ disabled: !editable }}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, { color: theme.text }]}
        />
        {secure && (
          <IconButton
            icon={isTextHidden ? 'eye' : 'eye-off'}
            accessibilityLabel={isTextHidden ? `Show ${label}` : `Hide ${label}`}
            onPress={() => setIsTextHidden((hidden) => !hidden)}
            color="textSecondary"
            size={20}
            disabled={!editable}
          />
        )}
      </View>

      {hasError && (
        <Text style={[styles.error, { color: theme.danger }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  label: {
    ...Typography.label,
    marginBottom: Spacing.two,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TouchTarget,
    borderRadius: Radius.md,
  },
  input: {
    ...Typography.body,
    flex: 1,
    minHeight: TouchTarget,
    paddingVertical: Spacing.two,
    paddingRight: Spacing.three,
  },
  error: {
    ...Typography.caption,
    marginTop: Spacing.one,
  },
  disabled: {
    opacity: Opacity.disabled,
  },
});
