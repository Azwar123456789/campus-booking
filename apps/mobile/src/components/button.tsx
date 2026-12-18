import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { MIN_TOUCH } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';

interface Props {
  title: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  /** primary: yellow main action · secondary: outlined · danger: red, for cancelling. */
  variant?: 'primary' | 'secondary' | 'danger';
}

/** The app's button: Campus Køreskole's yellow for the main action, with a spinner while busy. */
export function Button({
  title,
  onPress,
  busy = false,
  disabled = false,
  variant = 'primary',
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
        styles[variant],
        (pressed || inactive) && styles.dimmed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={colors.brand} />
      ) : (
        <Text
          style={[styles.title, variant === 'danger' && styles.titleOnDark]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 10,
    minHeight: MIN_TOUCH + 4,
    justifyContent: 'center',
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  primary: { backgroundColor: colors.cta },
  secondary: {
    backgroundColor: colors.card,
    borderColor: colors.brand,
    borderWidth: 1,
  },
  danger: { backgroundColor: colors.danger },
  dimmed: { opacity: 0.6 },
  title: { color: colors.brand, fontSize: 16, fontWeight: '700' },
  titleOnDark: { color: '#ffffff' },
});
