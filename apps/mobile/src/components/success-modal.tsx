import { Modal, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { colors, spacing } from '@/constants/theme';

/**
 * A clear confirmation in the middle of the screen: green tick, title, text and OK. Shown only after
 * the API has confirmed the action. React Native's own Modal, so it works on iPhone, Android and web.
 */
export function SuccessModal({
  visible,
  title,
  text,
  onClose,
}: {
  visible: boolean;
  title: string;
  text?: string;
  onClose: () => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.box} accessibilityRole="alert">
          <View style={styles.circle}>
            <Text style={styles.tick}>✓</Text>
          </View>
          <Text style={styles.title}>{title}</Text>
          {!!text && <Text style={styles.text}>{text}</Text>}
          <View style={styles.button}>
            <Button title="OK" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 42, 82, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  box: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  circle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#d1fae5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  tick: { color: colors.success, fontSize: 34, fontWeight: '800' },
  title: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  text: { color: colors.muted, fontSize: 15, textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: spacing.md },
});
