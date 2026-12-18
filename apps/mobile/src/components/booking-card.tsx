import type { MyBooking } from '@campus-booking/shared';
import {
  BOOKING_STATUS_LABELS,
  capitalizeFirst,
  DEFAULT_CANCELLATION_HOURS,
  dayLabel,
  gearLabel,
  isPastCancellationDeadline,
  lessonUnits,
  minutes,
  time,
} from '@campus-booking/shared';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MIN_TOUCH } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';

interface Props {
  booking: MyBooking;
  instructorName: string;
  now: number;
  /** Given for upcoming bookings only. Resolves when the API has answered. */
  onCancel?: (booking: MyBooking) => Promise<void>;
}

/**
 * One booking. Upcoming bookings can be cancelled in two steps ("Afbestil", then "Ja, afbestil"),
 * so a single tap never cancels by mistake. Works the same on iPhone, Android and web.
 */
export function BookingCard({ booking, instructorName, now, onCancel }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const { lesson } = booking;
  const tooLate = isPastCancellationDeadline(lesson.startsAt, now);

  async function cancel() {
    if (!onCancel) return;
    setBusy(true);
    await onCancel(booking);
    setBusy(false);
    setConfirming(false);
  }

  const details = [
    lesson.type === 'driving'
      ? `${minutes(lesson.startsAt, lesson.endsAt)} min (${lessonUnits(lesson.startsAt, lesson.endsAt)} lektioner)`
      : 'Teorihold',
    instructorName,
    gearLabel(booking.transmission),
    lesson.location,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.when}>
          <TypeBadge type={lesson.type} />
          <Text style={styles.day}>
            {capitalizeFirst(dayLabel(lesson.startsAt))}
          </Text>
          <Text style={styles.time}>
            {time(lesson.startsAt)}–{time(lesson.endsAt)}
          </Text>
        </View>
        <Text style={[styles.status, styles[booking.status]]}>
          {BOOKING_STATUS_LABELS[booking.status]}
        </Text>
      </View>
      <Text style={styles.details}>{details}</Text>
      {booking.instructorNote && (
        <Text style={styles.noteText}>Note: {booking.instructorNote}</Text>
      )}

      {onCancel &&
        (tooLate ? (
          <Text style={styles.hint}>
            Under {DEFAULT_CANCELLATION_HOURS} timer til start – kontakt
            køreskolen for at afbestille.
          </Text>
        ) : confirming ? (
          <View style={styles.actions}>
            <Text style={styles.question}>Afbestil tiden?</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => setConfirming(false)}
              disabled={busy}
              style={styles.textButton}
            >
              <Text style={styles.link}>Fortryd</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={cancel}
              disabled={busy}
              style={styles.dangerButton}
            >
              <Text style={styles.dangerText}>
                {busy ? 'Afbestiller…' : 'Ja, afbestil'}
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setConfirming(true)}
              style={styles.textButton}
            >
              <Text style={styles.cancelLink}>Afbestil</Text>
            </Pressable>
          </View>
        ))}
    </View>
  );
}

/** Driving and theory look different everywhere: icon and colour. */
export function TypeBadge({ type }: { type: 'driving' | 'theory' }) {
  const driving = type === 'driving';
  return (
    <Text
      style={[styles.badge, driving ? styles.badgeDriving : styles.badgeTheory]}
    >
      {driving ? '🚗 Kørsel' : '📖 Teori'}
    </Text>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 4,
  },
  badgeDriving: { backgroundColor: colors.brandLight, color: colors.brand },
  badgeTheory: { backgroundColor: '#fef3c7', color: '#78350f' },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.xs,
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  when: { flex: 1 },
  day: { color: colors.muted, fontSize: 13 },
  time: { color: colors.text, fontSize: 18, fontWeight: '700' },
  status: {
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  booked: { backgroundColor: colors.brandLight, color: colors.brand },
  completed: { backgroundColor: '#e7f6ee', color: colors.success },
  no_show: { backgroundColor: '#fdecea', color: colors.danger },
  cancelled: { backgroundColor: colors.surface, color: colors.muted },
  details: { color: colors.muted, fontSize: 14 },
  noteText: { color: colors.text, fontSize: 14, fontStyle: 'italic' },
  hint: { color: colors.muted, fontSize: 13, marginTop: spacing.xs },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  question: { flex: 1, color: colors.text, fontWeight: '600' },
  link: { color: colors.brand, fontSize: 15, fontWeight: '600' },
  cancelLink: { color: colors.danger, fontSize: 15, fontWeight: '600' },
  textButton: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  dangerButton: {
    backgroundColor: colors.danger,
    borderRadius: 8,
    paddingHorizontal: 14,
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
  },
  dangerText: { color: '#ffffff', fontWeight: '700' },
});
