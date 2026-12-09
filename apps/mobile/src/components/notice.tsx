import { StyleSheet, Text } from 'react-native';
import { colors, spacing } from '@/constants/theme';

/** A short message after an action: green for success, red for an error. */
export function Notice({ kind, text }: { kind: 'ok' | 'error'; text: string }) {
  return (
    <Text
      accessibilityRole={kind === 'error' ? 'alert' : 'text'}
      style={[styles.notice, kind === 'ok' ? styles.ok : styles.error]}
    >
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  notice: { padding: spacing.md, borderRadius: 10, fontSize: 15 },
  ok: { backgroundColor: '#e7f6ee', color: colors.success },
  error: { backgroundColor: '#fdecea', color: colors.danger },
});
