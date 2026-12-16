import { SymbolView } from 'expo-symbols';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { type ColorValue, Platform } from 'react-native';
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

const OverviewIcon = tabIcon({
  ios: 'house.fill',
  android: 'home',
  web: 'home',
});
const CalendarIcon = tabIcon({
  ios: 'calendar',
  android: 'calendar_month',
  web: 'calendar_month',
});
const CreateIcon = tabIcon({
  ios: 'plus.circle.fill',
  android: 'add_circle',
  web: 'add_circle',
});
const StudentsIcon = tabIcon({
  ios: 'person.2.fill',
  android: 'group',
  web: 'group',
});

/**
 * Tab Navigator. Students get Tider, Mine bookinger and Fremskridt; instructors and admins get
 * Overblik, Kalender, Opret and Elever. Tabs.Protected removes the other role's screens entirely (not only the tab buttons), and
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
        // Web only: iOS Safari draws its bottom toolbar over the lowest points of the page and cut off the
        // tab labels. Extra bottom padding lifts icons and labels clear of it; the native app is unchanged.
        ...(Platform.OS === 'web' && {
          tabBarStyle: { height: 61, paddingBottom: 12 },
        }),
      }}
    >
      {/* The Tider tab holds its own Stack, which draws the header: no second header here. Its first
          screen is the app's start address "/", so it is not protected; for staff it redirects to Overblik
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
          name="overblik"
          options={{ title: 'Overblik', tabBarIcon: OverviewIcon }}
        />
        <Tabs.Screen
          name="kalender"
          options={{
            title: 'Kalender',
            headerShown: false,
            tabBarIcon: CalendarIcon,
          }}
        />
        <Tabs.Screen
          name="opret"
          options={{
            title: 'Opret køretid',
            tabBarLabel: 'Opret',
            tabBarIcon: CreateIcon,
          }}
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
