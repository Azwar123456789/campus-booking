import { dayLabel, gearLabel, time } from '@campus-booking/shared';
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '@/constants/theme';

type Params = {
  id: string;
  startsAt: string;
  endsAt: string;
  instructor: string;
  transmission: string;
};

/** Details of one free time, read from the route parameters. Booking is added in the next stage. */
export default function LessonDetailsScreen() {
  const { startsAt, endsAt, instructor, transmission } =
    useLocalSearchParams<Params>();

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Køretime</Text>
      <View style={styles.card}>
        <Row label="Dato" value={dayLabel(startsAt)} />
        <Row label="Tid" value={`${time(startsAt)}–${time(endsAt)}`} />
        <Row label="Kørelærer" value={instructor} />
        <Row label="Gear" value={gearLabel(transmission || null)} last />
      </View>
      <Text style={styles.note}>Booking af tiden kommer i næste etape.</Text>
    </ScrollView>
  );
}

function Row({
  label,
  value,
  last = false,
}: {
  label: string;
  value: string;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, !last && styles.divider]}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface },
  content: { padding: spacing.md, gap: spacing.md },
  title: { color: colors.text, fontSize: 26, fontWeight: '800' },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 14,
    gap: spacing.md,
  },
  divider: { borderBottomColor: colors.line, borderBottomWidth: 1 },
  label: { color: colors.muted, fontSize: 15 },
  value: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
    textTransform: 'capitalize',
  },
  note: { color: colors.muted, textAlign: 'center' },
});
