import { SymbolView } from 'expo-symbols';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';
import { colors } from '@/constants/theme';
import { headerOptions } from '@/constants/layout';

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

/** Tab Navigator: the student's four areas. */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        ...headerOptions,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      {/* The Tider tab holds its own Stack, which draws the header: no second header here. */}
      <Tabs.Screen
        name="(tider)"
        options={{
          title: 'Tider',
          headerShown: false,
          tabBarIcon: TiderIcon,
        }}
      />
      <Tabs.Screen
        name="bookinger"
        options={{
          title: 'Mine bookinger',
          tabBarIcon: BookingsIcon,
        }}
      />
      <Tabs.Screen
        name="fremskridt"
        options={{
          title: 'Fremskridt',
          tabBarIcon: ProgressIcon,
        }}
      />
      <Tabs.Screen
        name="profil"
        options={{ title: 'Profil', tabBarIcon: ProfileIcon }}
      />
    </Tabs>
  );
}
