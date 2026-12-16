import { Stack } from 'expo-router';
import { headerOptions } from '@/constants/layout';

/** Nested Stack inside the Kalender tab (staff): the week, then one lesson with its actions. */
export default function CalendarStack() {
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="index" options={{ title: 'Kalender' }} />
      <Stack.Screen name="[id]" options={{ title: 'Lektion' }} />
    </Stack>
  );
}
