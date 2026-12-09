import type { LessonView, Page } from '@campus-booking/shared';
import { isWithinStudentBookingHours } from '@campus-booking/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text } from 'react-native';
import { LessonCard } from '@/components/lesson-card';
import { EmptyState, ErrorState, Loading } from '@/components/screen-state';
import { colors, spacing } from '@/constants/theme';
import { api, errorText } from '@/lib/api';

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; lessons: LessonView[]; hasMore: boolean };

/** Free driving lessons in the next 14 days (the API's default period). */
const QUERY = new URLSearchParams({
  type: 'driving',
  onlyAvailable: 'true',
  limit: '100',
}).toString();

export default function FreeTimesScreen() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const page = await api<Page<LessonView>>(`/lessons?${QUERY}`);
      // Students book start times 08:00–17:00 only. The API enforces it too; here we just hide the rest.
      const lessons = page.items.filter((l) =>
        isWithinStudentBookingHours(new Date(l.startsAt)),
      );
      setState({ status: 'ready', lessons, hasMore: page.hasMore });
    } catch (e) {
      setState({ status: 'error', message: errorText(e) });
    }
  }, []);

  // useFocusEffect, not useEffect: the list stays mounted while the details screen is on top,
  // so it must reload every time the tab or screen comes back into focus.
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function open(lesson: LessonView) {
    // Route parameters: the details screen gets the lesson's data in its URL params.
    router.push({
      pathname: '/tid/[id]',
      params: {
        id: lesson.id,
        startsAt: lesson.startsAt,
        endsAt: lesson.endsAt,
        instructor: `${lesson.instructor.firstName} ${lesson.instructor.lastName}`,
        transmission: lesson.transmission ?? '',
      },
    });
  }

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error')
    return (
      <ErrorState
        message={state.message}
        onRetry={() => {
          setState({ status: 'loading' });
          void load();
        }}
      />
    );

  return (
    <FlatList
      style={styles.list}
      contentContainerStyle={styles.content}
      data={state.lessons}
      keyExtractor={(lesson) => lesson.id}
      renderItem={({ item }) => <LessonCard lesson={item} onPress={open} />}
      refreshing={refreshing}
      onRefresh={refresh}
      ListEmptyComponent={
        <EmptyState
          title="Ingen ledige tider"
          text="Der er ingen ledige køretimer de næste 14 dage. Træk ned for at opdatere."
        />
      }
      ListFooterComponent={
        state.hasMore ? (
          <Text style={styles.more}>Der er flere tider end vist her.</Text>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.surface },
  content: { padding: spacing.md, flexGrow: 1 },
  more: { color: colors.muted, textAlign: 'center', padding: spacing.md },
});
