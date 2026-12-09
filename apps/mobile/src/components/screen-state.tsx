import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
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
      <Pressable accessibilityRole="button" onPress={onRetry}>
        <Text style={styles.link}>Prøv igen</Text>
      </Pressable>
    </View>
  );
}

export function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <View style={styles.center}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.text}>{text}</Text>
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
  link: {
    color: colors.brand,
    fontSize: 16,
    fontWeight: '600',
    padding: spacing.sm,
  },
  title: { color: colors.text, fontSize: 17, fontWeight: '600' },
  text: { color: colors.muted, fontSize: 15, textAlign: 'center' },
});
