import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MIN_TOUCH } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';

/** Loading, error and empty states, so every screen handles them the same way. */
export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.brand} />
    </View>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <View style={styles.center}>
      <Text style={styles.error}>{message}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={styles.linkButton}
      >
        <Text style={styles.link}>Prøv igen</Text>
      </Pressable>
    </View>
  );
}

export function EmptyState({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  /** Optional link to where the student can do something about it. */
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View style={styles.center}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.text}>{text}</Text>
      {action && (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          style={styles.linkButton}
        >
          <Text style={styles.link}>{action.label}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  error: { color: colors.danger, fontSize: 16, textAlign: 'center' },
  linkButton: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  link: {
    color: colors.brand,
    fontSize: 16,
    fontWeight: '600',
  },
  title: { color: colors.text, fontSize: 17, fontWeight: '600' },
  text: { color: colors.muted, fontSize: 15, textAlign: 'center' },
});
