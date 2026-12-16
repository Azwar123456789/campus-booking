import type { Instructor, Transmission } from '@campus-booking/shared';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MIN_TOUCH } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';

/** One pill in a row of choices; filled when selected. */
export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, selected && styles.chipSelected]}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Manual or automatic: the gear type the student books in (sent with the booking). */
export function GearToggle({
  value,
  onChange,
}: {
  value: Transmission;
  onChange: (gear: Transmission) => void;
}) {
  return (
    <View style={styles.row}>
      <Chip
        label="Manuelt gear"
        selected={value === 'manual'}
        onPress={() => onChange('manual')}
      />
      <Chip
        label="Automatgear"
        selected={value === 'automatic'}
        onPress={() => onChange('automatic')}
      />
    </View>
  );
}

/** All instructors, or one. Scrolls sideways when there are many. */
export function InstructorPicker({
  instructors,
  value,
  onChange,
}: {
  instructors: Instructor[];
  value: string | null;
  onChange: (instructorId: string | null) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      <Chip
        label="Alle kørelærere"
        selected={value === null}
        onPress={() => onChange(null)}
      />
      {instructors.map((i) => (
        <Chip
          key={i.id}
          label={i.firstName}
          selected={value === i.id}
          onPress={() => onChange(i.id)}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  chip: {
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 16,
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  chipSelected: { backgroundColor: colors.brand, borderColor: colors.brand },
  chipText: { color: colors.brand, fontSize: 14, fontWeight: '600' },
  chipTextSelected: { color: '#ffffff' },
});
