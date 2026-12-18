import type { GearOffer } from '@campus-booking/shared';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '@/components/button';
import { Chip } from '@/components/filters';
import { colors, spacing } from '@/constants/theme';
import { addDays, atTime, hhmm, sameDay, startOfDay, WEEKDAYS } from './dates';

export interface LessonFormValue {
  startsAt: string;
  endsAt: string;
  location: string;
  transmission: GearOffer;
}

const GEARS: { value: GearOffer; label: string }[] = [
  { value: 'manual', label: 'Manuelt' },
  { value: 'automatic', label: 'Automatisk' },
  { value: 'both', label: 'Begge' },
];

/**
 * Date, start time, length, gear and meeting place of a driving lesson. Used to create a lesson and to
 * change one. Only checks the input; every rule (overlap, booked lesson) is checked by the API.
 */
export function LessonForm({
  initial,
  allowBoth = true,
  submitLabel,
  busy,
  onSubmit,
}: {
  initial?: {
    startsAt: string;
    endsAt: string;
    location: string | null;
    transmission: GearOffer | null;
  };
  allowBoth?: boolean;
  submitLabel: string;
  busy: boolean;
  onSubmit: (value: LessonFormValue) => void;
}) {
  const [today] = useState(() => startOfDay(new Date()));
  const start = initial ? new Date(initial.startsAt) : null;
  const [day, setDay] = useState(() => (start ? startOfDay(start) : today));
  const [time, setTime] = useState(start ? hhmm(start) : '08:00');
  const [length, setLength] = useState(
    initial
      ? Math.round(
          (new Date(initial.endsAt).getTime() -
            new Date(initial.startsAt).getTime()) /
            60_000,
        )
      : 90,
  );
  const [gear, setGear] = useState<GearOffer>(
    initial?.transmission ?? 'manual',
  );
  const [location, setLocation] = useState(initial?.location ?? '');
  const [error, setError] = useState<string | null>(null);

  const days = Array.from({ length: 28 }, (_, i) => addDays(today, i));
  if (!days.some((d) => sameDay(d, day))) days.unshift(day);
  const gears = GEARS.filter((g) => allowBoth || g.value !== 'both');
  const chosenGear = !allowBoth && gear === 'both' ? 'manual' : gear;

  function submit() {
    const startsAt = atTime(day, time);
    if (!startsAt) {
      setError('Skriv starttiden som TT:MM, fx 08:30.');
      return;
    }
    setError(null);
    onSubmit({
      startsAt: startsAt.toISOString(),
      endsAt: new Date(startsAt.getTime() + length * 60_000).toISOString(),
      location: location.trim(),
      transmission: chosenGear,
    });
  }

  return (
    <View style={styles.form}>
      <Text style={styles.label}>Dato</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.hrow}
      >
        {days.map((d) => (
          <Chip
            key={d.toISOString()}
            label={`${WEEKDAYS[(d.getDay() + 6) % 7]} ${d.getDate()}/${d.getMonth() + 1}`}
            selected={sameDay(d, day)}
            onPress={() => setDay(d)}
          />
        ))}
      </ScrollView>
      <Text style={styles.label}>Starttid</Text>
      <TextInput
        style={styles.input}
        value={time}
        onChangeText={setTime}
        placeholder="08:00"
        keyboardType="numbers-and-punctuation"
        maxLength={5}
        accessibilityLabel="Starttid"
      />
      <Text style={styles.label}>Varighed</Text>
      <View style={styles.row}>
        {[90, 45].map((m) => (
          <Chip
            key={m}
            label={`${m} min`}
            selected={length === m}
            onPress={() => setLength(m)}
          />
        ))}
      </View>
      <Text style={styles.label}>Gear</Text>
      <View style={styles.row}>
        {gears.map((g) => (
          <Chip
            key={g.value}
            label={g.label}
            selected={chosenGear === g.value}
            onPress={() => setGear(g.value)}
          />
        ))}
      </View>
      <Text style={styles.label}>Mødested (valgfrit)</Text>
      <TextInput
        style={styles.input}
        value={location}
        onChangeText={setLocation}
        maxLength={200}
        accessibilityLabel="Mødested"
      />
      {error && <Text style={styles.error}>{error}</Text>}
      <Button title={submitLabel} onPress={submit} busy={busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.xs },
  label: { color: colors.text, fontWeight: '600', marginTop: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  hrow: { flexDirection: 'row', gap: spacing.sm, paddingVertical: 2 },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: colors.text,
  },
  error: { color: colors.danger, marginTop: spacing.sm },
});
