import { Stack } from 'expo-router';
import { LogoutButton } from '@/components/logout-button';
import { colors } from '@/constants/theme';

/** Nested Stack inside the Tider tab: the list of free times, then the details of one. */
export default function TiderStack() {
  return (
    <Stack screenOptions={{ headerTintColor: colors.brand }}>
      <Stack.Screen
        name="index"
        options={{ title: 'Ledige tider', headerRight: () => <LogoutButton /> }}
      />
      <Stack.Screen name="tid/[id]" options={{ title: 'Bookingdetaljer' }} />
    </Stack>
  );
}
