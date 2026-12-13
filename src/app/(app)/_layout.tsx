import { Stack } from 'expo-router';

// Deep links to a details page still have the tabs underneath, so Back returns to the app.
export const unstable_settings = {
  anchor: '(tabs)',
};

export default function AppLayout() {
  return (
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
  );
}
