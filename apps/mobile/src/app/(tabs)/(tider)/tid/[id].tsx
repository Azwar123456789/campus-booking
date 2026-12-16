import {
  capitalizeFirst,
  DEFAULT_CANCELLATION_HOURS,
  dayLabel,
  gearLabel,
  lessonUnits,
  minutes,
  time,
} from '@campus-booking/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { SuccessModal } from '@/components/success-modal';
import { screenContent, scrollProps } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';
import { api, ApiError, errorText } from '@/lib/api';

type Params = {
  id: string;
  startsAt: string;
  endsAt: string;
  instructor: string;
  location: string;
  gear: 'manual' | 'automatic';
};

type Result =
  { kind: 'booked' } | { kind: 'error'; text: string; gone: boolean };

/**
 * Booking details and confirmation. The screen itself is the confirmation step: nothing is booked
 * until the student presses "Bekræft booking". The API checks every rule again inside a transaction.
 */
export default function BookLessonScreen() {
  const { id, startsAt, endsAt, instructor, location, gear } =
    useLocalSearchParams<Params>();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  async function book() {
    setBusy(true);
    setResult(null);
    try {
      // The chosen gear is sent along: a slot offering both needs it, and it is stored on the booking.
      await api(`/lessons/${id}/bookings`, {
        method: 'POST',
        body: { transmission: gear },
      });
      setResult({ kind: 'booked' });
      setShowSuccess(true);
    } catch (e) {
      // 409: someone else was faster, or a booking rule refused it. 404: the time no longer exists.
      const gone =
        e instanceof ApiError && (e.status === 404 || e.code === 'LESSON_FULL');
      setResult({ kind: 'error', text: errorText(e), gone });
    } finally {
      setBusy(false);
    }
  }

  const length = minutes(startsAt, endsAt);
  return (
    <ScrollView
      {...scrollProps}
      style={styles.screen}
      contentContainerStyle={styles.content}
    >
      <Text style={styles.title}>Book køretime</Text>
      <View style={styles.card}>
        <Row label="Dato" value={capitalizeFirst(dayLabel(startsAt))} />
        <Row label="Tid" value={`${time(startsAt)}–${time(endsAt)}`} />
        <Row
          label="Varighed"
          value={`${length} min (${lessonUnits(startsAt, endsAt)} lektioner)`}
        />
        <Row label="Kørelærer" value={instructor} />
        <Row label="Gear" value={gearLabel(gear)} last={!location} />
        {!!location && <Row label="Mødested" value={location} last />}
      </View>

      <SuccessModal
        visible={showSuccess}
        title="Tiden er booket"
        text={`${capitalizeFirst(dayLabel(startsAt))} kl. ${time(startsAt)} med ${instructor}.`}
        onClose={() => setShowSuccess(false)}
      />
      {result?.kind === 'booked' ? (
        <>
          <Button
            title="Se mine bookinger"
            onPress={() => {
              // Close the details screen first, so the Tider tab shows the list next time.
              router.back();
              router.navigate('/bookinger');
            }}
          />
          <Button
            title="Book en tid mere"
            variant="secondary"
            onPress={() => router.back()}
          />
        </>
      ) : (
        <>
          <Text style={styles.note}>
            Du kan afbestille gratis indtil {DEFAULT_CANCELLATION_HOURS} timer
            før start.
          </Text>
          {result?.kind === 'error' && (
            <Notice kind="error" text={result.text} />
          )}
          {result?.kind === 'error' && result.gone ? (
            <Button
              title="Tilbage til ledige tider"
              onPress={() => router.back()}
            />
          ) : (
            <Button title="Bekræft booking" onPress={book} busy={busy} />
          )}
        </>
      )}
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
  content: screenContent,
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
  },
  note: { color: colors.muted, textAlign: 'center' },
});
