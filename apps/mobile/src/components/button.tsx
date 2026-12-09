import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colors, spacing } from '@/constants/theme';

interface Props {
  title: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
}

/** The app's main button: Campus Køreskole's yellow, with a spinner while busy. */
export function Button({
  title,
  onPress,
  busy = false,
  disabled = false,
}: Props) {
  const inactive = busy || disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy }}
      onPress={onPress}
      disabled={inactive}
      style={({ pressed }) => [
        styles.button,
        (pressed || inactive) && styles.dimmed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <Text style={styles.title}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: colors.cta,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  dimmed: { opacity: 0.6 },
  title: { color: colors.brand, fontSize: 16, fontWeight: '700' },
});
