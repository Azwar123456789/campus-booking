import {
  type BookingFilter,
  groupBookings,
  type Instructor,
  type MyBooking,
} from '@campus-booking/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { BookingCard } from '@/components/booking-card';
import { Button } from '@/components/button';
import { Chip } from '@/components/filters';
import { Notice } from '@/components/notice';
import { EmptyState, ErrorState, Loading } from '@/components/screen-state';
import { SuccessModal } from '@/components/success-modal';
import { screenContent, scrollProps } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';
import { api, errorText } from '@/lib/api';
import { useApi, useNowOnFocus } from '@/lib/use-api';

const FILTERS: { value: BookingFilter; label: string }[] = [
  { value: 'all', label: 'Alle' },
  { value: 'driving', label: 'Kørsel' },
  { value: 'theory', label: 'Teori' },
];

/**
 * All of the student's bookings, driving and theory together: Kommende (next first), Tidligere
 * (latest first) and Afbestilte, the same groups as the web portal (groupBookings).
 */
export default function MyBookingsScreen() {
  const bookings = useApi<MyBooking[]>('/bookings');
  const instructors = useApi<Instructor[]>('/instructors');
  const now = useNowOnFocus();
  const [filter, setFilter] = useState<BookingFilter>('all');
  const [error, setError] = useState<string | null>(null);
  const [cancelled, setCancelled] = useState(false);

  async function cancel(booking: MyBooking) {
    try {
      // Not DELETE: the booking is kept with status 'cancelled', so history and progress stay right.
      await api(`/bookings/${booking.id}/cancellation`, { method: 'POST' });
      setError(null);
      setCancelled(true);
    } catch (e) {
      setError(errorText(e));
    }
    // Reload either way: after an error the list may also have changed (e.g. the time was cancelled).
    await bookings.reload();
  }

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
  const groups = groupBookings(bookings.state.data, now, filter);
  const sections = [
    { title: 'Kommende', data: groups.upcoming, upcoming: true },
    { title: 'Tidligere', data: groups.earlier, upcoming: false },
    { title: 'Afbestilte', data: groups.cancelled, upcoming: false },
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
            text="Tiden er nu ledig for andre."
            onClose={() => setCancelled(false)}
          />
          <View style={styles.actions}>
            <View style={styles.action}>
              <Button
                title="Book køretid"
                onPress={() => router.navigate('/')}
              />
            </View>
            <View style={styles.action}>
              <Button
                title="Book teori"
                variant="secondary"
                onPress={() => router.navigate('/teori')}
              />
            </View>
          </View>
          <View style={styles.filters}>
            {FILTERS.map((f) => (
              <Chip
                key={f.value}
                label={f.label}
                selected={filter === f.value}
                onPress={() => setFilter(f.value)}
              />
            ))}
          </View>
          {error && <Notice kind="error" text={error} />}
        </View>
      }
      renderSectionHeader={({ section }) => (
        <Text style={styles.sectionTitle}>
          {section.title} ({section.data.length})
        </Text>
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
          title="Ingen bookinger"
          text={
            filter === 'all'
              ? 'Book en køretid eller et teorihold med knapperne ovenfor.'
              : 'Ingen bookinger af denne type.'
          }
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
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
  filters: { flexDirection: 'row', gap: spacing.sm },
  sectionTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
  },
});
