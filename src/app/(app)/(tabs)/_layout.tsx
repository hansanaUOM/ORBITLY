import { Tabs } from 'expo-router';

import { Icon, type IconName } from '@/components/ui/icon';
import { TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// The tab bar passes `focused`; map it to palette keys so icons match the tint colours below.
function tabIcon(name: IconName) {
  function TabIcon({ focused }: { focused: boolean }) {
    return <Icon name={name} color={focused ? 'primary' : 'textMuted'} />;
  }
  return TabIcon;
}

export default function TabsLayout() {
  const theme = useTheme();

  return (
    <Tabs
      screenOptions={{
        // Header and tab bar backgrounds come from the navigation theme (`card` = surface).
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: { borderTopColor: theme.border },
        tabBarItemStyle: { minHeight: TouchTarget },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          // Home renders its own hero header (safe-area top handled by <Screen>).
          headerShown: false,
          tabBarIcon: tabIcon('home'),
          tabBarButtonTestID: 'tab-home',
        }}
      />
      <Tabs.Screen name="favourites" options={{ title: 'Favourites', tabBarIcon: tabIcon('heart'), tabBarButtonTestID: 'tab-favourites' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: tabIcon('user'), tabBarButtonTestID: 'tab-profile' }} />
    </Tabs>
  );
}
