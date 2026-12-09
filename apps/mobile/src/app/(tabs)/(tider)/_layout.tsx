import { Stack } from 'expo-router';
import { headerOptions } from '@/constants/layout';

/** Nested Stack inside the Tider tab: the list of free times, then the details of one. */
export default function TiderStack() {
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="index" options={{ title: 'Ledige tider' }} />
      <Stack.Screen name="tid/[id]" options={{ title: 'Bookingdetaljer' }} />
    </Stack>
  );
}
