import { Stack } from 'expo-router';
import { headerOptions } from '@/constants/layout';

/** Nested Stack inside the Tider tab: free driving times and their details, and theory classes. */
export default function TiderStack() {
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="index" options={{ title: 'Ledige tider' }} />
      <Stack.Screen name="tid/[id]" options={{ title: 'Bookingdetaljer' }} />
      <Stack.Screen name="teori" options={{ title: 'Book teori' }} />
    </Stack>
  );
}
