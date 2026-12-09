import type { LessonView } from '@campus-booking/shared';
import {
  capitalizeFirst,
  dayLabel,
  gearLabel,
  time,
} from '@campus-booking/shared';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '@/constants/theme';

interface Props {
  lesson: LessonView;
  onPress: (lesson: LessonView) => void;
}

/** One free driving lesson in the list. Gets its data and its click handler as props. */
export function LessonCard({ lesson, onPress }: Props) {
  const { instructor } = lesson;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress(lesson)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.text}>
        <Text style={styles.day}>
          {capitalizeFirst(dayLabel(lesson.startsAt))}
        </Text>
        <Text style={styles.time}>
          {time(lesson.startsAt)}–{time(lesson.endsAt)}
        </Text>
        <Text style={styles.meta}>
          {instructor.firstName} {instructor.lastName} ·{' '}
          {gearLabel(lesson.transmission)}
        </Text>
        {lesson.location && <Text style={styles.meta}>{lesson.location}</Text>}
      </View>
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  pressed: { backgroundColor: colors.brandLight },
  text: { flex: 1, gap: 2 },
  day: { color: colors.muted, fontSize: 13 },
  time: { color: colors.text, fontSize: 18, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 14 },
  chevron: { color: colors.brand, fontSize: 28, paddingLeft: spacing.sm },
});
