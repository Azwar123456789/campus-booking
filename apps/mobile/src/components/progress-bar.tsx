import { progressText } from '@campus-booking/shared';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '@/constants/theme';

/** "6 af 26" (extra lessons beyond the goal shown separately): a label and a bar whose filled width is the share done (Flexbox, no library). */
export function ProgressBar({
  label,
  done,
  goal,
}: {
  label: string;
  done: number;
  goal: number;
}) {
  const share = goal > 0 ? Math.min(done / goal, 1) : 0;
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.count}>{progressText(done, goal)}</Text>
      </View>
      <View
        style={styles.track}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: goal, now: done }}
      >
        <View style={[styles.fill, { width: `${share * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.xs },
  header: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { color: colors.text, fontSize: 15, fontWeight: '600' },
  count: { color: colors.muted, fontSize: 15 },
  track: {
    height: 10,
    borderRadius: 999,
    backgroundColor: colors.brandLight,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.brand, borderRadius: 999 },
});
