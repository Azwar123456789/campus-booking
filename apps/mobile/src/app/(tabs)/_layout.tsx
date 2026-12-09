import { Tabs } from 'expo-router/js-tabs';
import { LogoutButton } from '@/components/logout-button';
import { colors } from '@/constants/theme';

/** Tab Navigator: the student's three areas. */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        headerTintColor: colors.brand,
        headerRight: () => <LogoutButton />,
      }}
    >
      {/* The Tider tab holds its own Stack, which draws the header: no second header here. */}
      <Tabs.Screen
        name="(tider)"
        options={{ title: 'Tider', headerShown: false }}
      />
      <Tabs.Screen name="bookinger" options={{ title: 'Mine bookinger' }} />
      <Tabs.Screen name="fremskridt" options={{ title: 'Fremskridt' }} />
    </Tabs>
  );
}
