import { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Icon } from '@/components/ui/icon';
import { BorderWidth, MaxContentWidth, Spacing } from '@/constants/theme';
import { useIsOnline } from '@/features/offline/use-is-online';
import { useTheme } from '@/hooks/use-theme';

export const OFFLINE_BANNER_MESSAGE = "You're offline — showing saved content";

const OFFLINE_ICON_SIZE = 20;

/**
 * Connectivity notice (T31). Renders only when the device is known to be offline (`false`); online
 * (`true`) and unknown (`null`) render nothing, so it takes no space. It owns the top/side safe
 * area, so place it at the very top of a layout (see the `(app)` layout).
 */
export function OfflineBanner({ testID = 'offline-banner' }: { testID?: string }) {
  const isOnline = useIsOnline();
  return isOnline === false ? <OfflineBannerContent testID={testID} /> : null;
}

function OfflineBannerContent({ testID }: { testID: string }) {
  const theme = useTheme();

  // Android announces the live region when it appears; iOS has no live regions, so announce once
  // each time the banner is shown.
  useEffect(() => {
    if (Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(OFFLINE_BANNER_MESSAGE);
    }
  }, []);

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.root, { backgroundColor: theme.surfaceElevated, borderBottomColor: theme.warning }]}>
      <View
        accessible
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        accessibilityLabel={OFFLINE_BANNER_MESSAGE}
        style={styles.content}
        testID={testID}>
        <Icon name="wifi-off" size={OFFLINE_ICON_SIZE} color="warning" testID={`${testID}-icon`} />
        <ThemedText type="label" themeColor="warning" style={styles.message}>
          {OFFLINE_BANNER_MESSAGE}
        </ThemedText>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    borderBottomWidth: BorderWidth.default,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  message: {
    flexShrink: 1,
  },
});
