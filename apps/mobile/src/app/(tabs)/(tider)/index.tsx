import type {
  Instructor,
  LessonView,
  Page,
  Transmission,
} from '@campus-booking/shared';
import { isWithinStudentBookingHours } from '@campus-booking/shared';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { GearToggle, InstructorPicker } from '@/components/filters';
import { LessonCard } from '@/components/lesson-card';
import { EmptyState, ErrorState, Loading } from '@/components/screen-state';
import { screenContent, scrollProps } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';

/** Free driving lessons in the next 14 days (the API's default period), filtered by gear and instructor. */
export default function FreeTimesScreen() {
  const { session } = useSession();
  // "/" is the app's start address for everyone; staff start on Overblik instead.
  if (session && session.user.role !== 'student')
    return <Redirect href="/overblik" />;
  return <FreeTimes />;
}

function FreeTimes() {
  const [gear, setGear] = useState<Transmission>('manual');
  const [instructorId, setInstructorId] = useState<string | null>(null);

  // The filters are query parameters: the API filters in the database (ADR-029).
  const query = new URLSearchParams({
    type: 'driving',
    onlyAvailable: 'true',
    transmission: gear,
    limit: '100',
    ...(instructorId ? { instructorId } : {}),
  }).toString();
  const lessons = useApi<Page<LessonView>>(`/lessons?${query}`);
  const instructors = useApi<Instructor[]>('/instructors');

  function open(lesson: LessonView) {
    // Route parameters: the details screen gets the lesson and the chosen gear in its URL params.
    router.push({
      pathname: '/tid/[id]',
      params: {
        id: lesson.id,
        startsAt: lesson.startsAt,
        endsAt: lesson.endsAt,
        instructor: `${lesson.instructor.firstName} ${lesson.instructor.lastName}`,
        location: lesson.location ?? '',
        gear,
      },
    });
  }

  const filters = (
    <View style={styles.filters}>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push('/teori')}
        style={styles.theoryLink}
      >
        <Text style={styles.theoryText}>📖 Book teori ›</Text>
      </Pressable>
      <GearToggle value={gear} onChange={setGear} />
      {instructors.state.status === 'ready' && (
        <InstructorPicker
          instructors={instructors.state.data}
          value={instructorId}
          onChange={setInstructorId}
        />
      )}
    </View>
  );

  if (lessons.state.status === 'loading') return <Loading />;
  if (lessons.state.status === 'error')
    return (
      <ErrorState message={lessons.state.message} onRetry={lessons.retry} />
    );

  // Students book start times 08:00–17:00 only. The API enforces it too; here we just hide the rest.
  const page = lessons.state.data;
  const bookable = page.items.filter((l) =>
    isWithinStudentBookingHours(new Date(l.startsAt)),
  );

  return (
    <FlatList
      {...scrollProps}
      style={styles.list}
      contentContainerStyle={styles.content}
      data={bookable}
      keyExtractor={(lesson) => lesson.id}
      renderItem={({ item }) => <LessonCard lesson={item} onPress={open} />}
      refreshing={lessons.refreshing}
      onRefresh={lessons.refresh}
      ListHeaderComponent={filters}
      ListEmptyComponent={
        <EmptyState
          title="Ingen ledige tider"
          text="Der er ingen ledige køretimer de næste 14 dage med dette valg. Prøv en anden kørelærer eller geartype."
        />
      }
      ListFooterComponent={
        page.hasMore ? (
          <Text style={styles.more}>Der er flere tider end vist her.</Text>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.surface },
  // The cards have their own bottom margin, so the list needs no gap.
  content: { ...screenContent, gap: 0 },
  filters: { gap: spacing.sm, marginBottom: spacing.sm },
  theoryLink: {
    minHeight: 44,
    justifyContent: 'center',
    alignSelf: 'flex-end',
  },
  theoryText: { color: colors.brand, fontWeight: '700' },
  more: { color: colors.muted, textAlign: 'center', padding: spacing.md },
});
