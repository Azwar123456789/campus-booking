import { Stack } from 'expo-router';
import { headerOptions } from '@/constants/layout';

/** Nested Stack inside the Elever tab (staff): search, then one student's profile. */
export default function StudentsStack() {
  return (
    <Stack screenOptions={headerOptions}>
      <Stack.Screen name="index" options={{ title: 'Elever' }} />
      <Stack.Screen name="[id]" options={{ title: 'Elevprofil' }} />
    </Stack>
  );
}
