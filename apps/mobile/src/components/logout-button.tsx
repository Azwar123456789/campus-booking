import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, spacing } from '@/constants/theme';
import { useSession } from '@/lib/session';

/** "Log ud" in the header. Changing the session is enough: the root layout's guard shows login. */
export function LogoutButton() {
  const { signOut } = useSession();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => signOut()}
      style={styles.button}
    >
      <Text style={styles.text}>Log ud</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  text: { color: colors.brand, fontSize: 16, fontWeight: '600' },
});
