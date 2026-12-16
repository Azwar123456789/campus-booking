import type { Instructor, MyBooking } from '@campus-booking/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { BookingCard } from '@/components/booking-card';
import { Button } from '@/components/button';
import { Notice } from '@/components/notice';
import { SuccessModal } from '@/components/success-modal';
import { EmptyState, ErrorState, Loading } from '@/components/screen-state';
import { screenContent, scrollProps } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';
import { api, errorText } from '@/lib/api';
import { useApi, useNowOnFocus } from '@/lib/use-api';

/** The student's own bookings: upcoming ones can be cancelled, earlier ones show their status. */
export default function MyBookingsScreen() {
  const bookings = useApi<MyBooking[]>('/bookings');
  const instructors = useApi<Instructor[]>('/instructors');
  const now = useNowOnFocus();
  const [message, setMessage] = useState<{
    kind: 'ok' | 'error';
    text: string;
  } | null>(null);
  const [cancelled, setCancelled] = useState(false);

  async function cancel(booking: MyBooking) {
    try {
      // Not DELETE: the booking is kept with status 'cancelled', so history and progress stay right.
      await api(`/bookings/${booking.id}/cancellation`, { method: 'POST' });
      setMessage(null);
      setCancelled(true);
    } catch (e) {
      setMessage({ kind: 'error', text: errorText(e) });
    }
    // Reload either way: after an error the list may also have changed (e.g. the time was cancelled).
    await bookings.reload();
  }

  // The Tider tab's first screen ("/"): free times, ready to book another lesson.
  const findTime = () => router.navigate('/');

  if (bookings.state.status === 'loading') return <Loading />;
  if (bookings.state.status === 'error')
    return (
      <ErrorState message={bookings.state.message} onRetry={bookings.retry} />
    );

  const nameOf = (id: string) => {
    if (instructors.state.status !== 'ready') return '';
    const i = instructors.state.data.find((x) => x.id === id);
    return i ? `${i.firstName} ${i.lastName}` : '';
  };
  const all = bookings.state.data;
  const upcoming = all
    .filter(
      (b) =>
        b.status === 'booked' && new Date(b.lesson.startsAt).getTime() > now,
    )
    .sort((a, b) => a.lesson.startsAt.localeCompare(b.lesson.startsAt));
  const earlier = all
    .filter((b) => !upcoming.includes(b))
    .sort((a, b) => b.lesson.startsAt.localeCompare(a.lesson.startsAt));
  const sections = [
    { title: 'Kommende', data: upcoming, upcoming: true },
    { title: 'Tidligere', data: earlier, upcoming: false },
  ].filter((s) => s.data.length > 0);

  return (
    <SectionList
      {...scrollProps}
      style={styles.list}
      contentContainerStyle={styles.content}
      sections={sections}
      keyExtractor={(b) => b.id}
      stickySectionHeadersEnabled={false}
      refreshing={bookings.refreshing}
      onRefresh={bookings.refresh}
      ListHeaderComponent={
        <View style={styles.header}>
          <SuccessModal
            visible={cancelled}
            title="Bookingen er afbestilt"
            text="Tiden er nu ledig for andre elever."
            onClose={() => setCancelled(false)}
          />
          {message && <Notice kind={message.kind} text={message.text} />}
          {sections.length > 0 && (
            <Button
              title="Book en ny tid"
              variant="secondary"
              onPress={findTime}
            />
          )}
        </View>
      }
      renderSectionHeader={({ section }) => (
        <Text style={styles.sectionTitle}>{section.title}</Text>
      )}
      renderItem={({ item, section }) => (
        <BookingCard
          booking={item}
          instructorName={nameOf(item.lesson.instructorId)}
          now={now}
          onCancel={section.upcoming ? cancel : undefined}
        />
      )}
      ListEmptyComponent={
        <EmptyState
          title="Ingen bookinger endnu"
          text="Find en ledig køretime, og book den på et øjeblik."
          action={{ label: 'Se ledige tider', onPress: findTime }}
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.surface },
  // The cards have their own bottom margin, so the list needs no gap.
  content: { ...screenContent, gap: 0 },
  header: { gap: spacing.sm, marginBottom: spacing.sm },
  sectionTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
});
