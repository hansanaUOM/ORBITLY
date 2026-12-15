import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/features/offline/components/offline-banner';
import { useTheme } from '@/hooks/use-theme';

// Deep links to a details page still have the tabs underneath, so Back returns to the app.
export const unstable_settings = {
  anchor: '(tabs)',
};

export default function AppLayout() {
  const theme = useTheme();

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Above every tab and stack screen of the signed-in app; renders nothing unless offline (T31). */}
      <OfflineBanner />
      {/*
        Always mounted, so the Stack never remounts when the banner toggles. A nested provider
        measures insets for its own frame (native, per view), so while the banner covers the status
        bar, headers and screens below it get a top inset of 0 instead of padding twice.
      */}
      <SafeAreaProvider style={styles.content}>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="discovery/[id]"
            options={{
              title: 'Details',
              // iOS 26 makes stack headers transparent by default (SDK 58); keep a solid header so
              // content never scrolls underneath it.
              headerTransparent: false,
              headerBackButtonDisplayMode: 'minimal',
            }}
          />
        </Stack>
      </SafeAreaProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1 },
});
