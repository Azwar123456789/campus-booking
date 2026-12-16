import { SymbolView } from 'expo-symbols';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { colors } from '@/constants/theme';
import { headerOptions } from '@/constants/layout';
import { useSession } from '@/lib/session';

type SymbolName = ComponentProps<typeof SymbolView>['name'];

/** Tab icon: SF Symbol on iPhone, Material Symbol on Android and web (expo-symbols). */
function tabIcon(name: SymbolName) {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <SymbolView name={name} tintColor={color} size={size} />;
  }
  return TabIcon;
}

// Created once, outside the layout, so the icons are not new components on every render.
const TiderIcon = tabIcon({
  ios: 'car.fill',
  android: 'directions_car',
  web: 'directions_car',
});
const BookingsIcon = tabIcon({
  ios: 'calendar',
  android: 'event',
  web: 'event',
});
const ProgressIcon = tabIcon({
  ios: 'chart.bar.fill',
  android: 'bar_chart',
  web: 'bar_chart',
});
const ProfileIcon = tabIcon({
  ios: 'person.crop.circle',
  android: 'account_circle',
  web: 'account_circle',
});

const TodayIcon = tabIcon({
  ios: 'clock.fill',
  android: 'schedule',
  web: 'schedule',
});
const StudentsIcon = tabIcon({
  ios: 'person.2.fill',
  android: 'group',
  web: 'group',
});

/**
 * Tab Navigator. Students get Tider, Mine bookinger and Fremskridt; instructors and admins get I dag
 * and Elever. Tabs.Protected removes the other role's screens entirely (not only the tab buttons), and
 * the API checks the role on every request as well. Profil is shared.
 */
export default function TabsLayout() {
  const { session } = useSession();
  const isStudent = session?.user.role === 'student';
  return (
    <Tabs
      screenOptions={{
        ...headerOptions,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      {/* The Tider tab holds its own Stack, which draws the header: no second header here. Its first
          screen is the app's start address "/", so it is not protected; for staff it redirects to I dag
          and its tab button is hidden. */}
      <Tabs.Screen
        name="(tider)"
        options={{
          title: 'Tider',
          headerShown: false,
          tabBarIcon: TiderIcon,
          href: isStudent ? undefined : null,
        }}
      />
      <Tabs.Protected guard={isStudent}>
        <Tabs.Screen
          name="bookinger"
          options={{ title: 'Mine bookinger', tabBarIcon: BookingsIcon }}
        />
        <Tabs.Screen
          name="fremskridt"
          options={{ title: 'Fremskridt', tabBarIcon: ProgressIcon }}
        />
      </Tabs.Protected>
      <Tabs.Protected guard={!isStudent}>
        <Tabs.Screen
          name="i-dag"
          options={{ title: 'I dag', tabBarIcon: TodayIcon }}
        />
        <Tabs.Screen
          name="elever"
          options={{
            title: 'Elever',
            headerShown: false,
            tabBarIcon: StudentsIcon,
          }}
        />
      </Tabs.Protected>
      <Tabs.Screen
        name="profil"
        options={{ title: 'Profil', tabBarIcon: ProfileIcon }}
      />
    </Tabs>
  );
}
