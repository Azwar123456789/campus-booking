import type { CalendarLesson } from '@campus-booking/shared';
import {
  capitalizeFirst,
  dayKey,
  dayLabel,
  gearLabel,
  time,
} from '@campus-booking/shared';
import { router } from 'expo-router';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/card';
import { EmptyState, ErrorState, Loading } from '@/components/screen-state';
import { screenContent, scrollProps } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { useApi, useNowOnFocus } from '@/lib/use-api';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Staff start screen: own lessons today and the next 7 days (admins: everyone's), from the same
 * calendar endpoint as the web portal. The next booked student is shown first.
 */
export default function OverviewScreen() {
  const { session } = useSession();
  const now = useNowOnFocus();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const query = new URLSearchParams({
    from: start.toISOString(),
    to: new Date(start.getTime() + 8 * DAY_MS).toISOString(),
  }).toString();
  const calendar = useApi<CalendarLesson[]>(`/lessons/calendar?${query}`);

  if (calendar.state.status === 'loading') return <Loading />;
  if (calendar.state.status === 'error')
    return (
      <ErrorState message={calendar.state.message} onRetry={calendar.retry} />
    );

  const isAdmin = session?.user.role === 'admin';
  const lessons = calendar.state.data.filter(
    (l) => l.status !== 'cancelled' && new Date(l.endsAt).getTime() > now,
  );
  const booked = (l: CalendarLesson) =>
    l.participants.filter((p) => p.status === 'booked');
  const next = lessons.find((l) => booked(l).length > 0);
  const days = new Map<string, CalendarLesson[]>();
  for (const l of lessons)
    days.set(dayKey(l.startsAt), [...(days.get(dayKey(l.startsAt)) ?? []), l]);
  const sections = [...days.values()].map((data) => ({
    title: capitalizeFirst(dayLabel(data[0].startsAt)),
    data,
  }));
  const openStudent = (id: string) =>
    router.push({ pathname: '/elever/[id]', params: { id } });

  return (
    <SectionList
      {...scrollProps}
      style={styles.list}
      contentContainerStyle={styles.content}
      sections={sections}
      keyExtractor={(l) => l.id}
      stickySectionHeadersEnabled={false}
      refreshing={calendar.refreshing}
      onRefresh={calendar.refresh}
      ListHeaderComponent={
        <View style={styles.header}>
          <Text style={styles.hello}>Hej {session?.user.firstName}</Text>
          <Card title="Næste elev">
            {next ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => openStudent(booked(next)[0].student.id)}
              >
                <Text style={styles.nextName}>
                  {booked(next)
                    .map((p) => `${p.student.firstName} ${p.student.lastName}`)
                    .join(', ')}
                </Text>
                <Text style={styles.muted}>
                  {capitalizeFirst(dayLabel(next.startsAt))} kl.{' '}
                  {time(next.startsAt)}
                  {next.location ? ` · ${next.location}` : ''}
                </Text>
                <Text style={styles.link}>Se elevprofil ›</Text>
              </Pressable>
            ) : (
              <Text style={styles.muted}>
                Ingen bookede lektioner de næste 7 dage.
              </Text>
            )}
          </Card>
        </View>
      }
      renderSectionHeader={({ section }) => (
        <Text style={styles.section}>{section.title}</Text>
      )}
      renderItem={({ item }) => {
        const students = booked(item);
        const done = item.participants.filter((p) => p.status !== 'booked');
        const first = students[0] ?? done[0];
        return (
          <Pressable
            accessibilityRole="button"
            disabled={!first}
            onPress={() => first && openStudent(first.student.id)}
            style={styles.item}
          >
            <Text style={styles.time}>
              {time(item.startsAt)}–{time(item.endsAt)}
            </Text>
            <View style={styles.itemBody}>
              <Text style={styles.itemTitle}>
                {item.type === 'theory'
                  ? `Teori · ${item.participants.length} deltagere`
                  : first
                    ? `${first.student.firstName} ${first.student.lastName}`
                    : 'Ledig tid'}
              </Text>
              <Text style={styles.muted}>
                {[
                  isAdmin
                    ? `${item.instructor.firstName} ${item.instructor.lastName}`
                    : null,
                  gearLabel(first?.transmission ?? item.transmission),
                  item.location,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          </Pressable>
        );
      }}
      ListEmptyComponent={
        <EmptyState
          title="Ingen lektioner"
          text="Du har ingen lektioner i dag eller de næste 7 dage."
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.surface },
  content: { ...screenContent, gap: spacing.sm },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  hello: { color: colors.text, fontSize: 26, fontWeight: '800' },
  nextName: { color: colors.text, fontSize: 18, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 14 },
  link: { color: colors.brand, fontWeight: '700', marginTop: spacing.sm },
  section: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
    marginTop: spacing.md,
  },
  item: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    minHeight: 44,
  },
  time: { color: colors.brand, fontWeight: '700', width: 96 },
  itemBody: { flex: 1, gap: 2 },
  itemTitle: { color: colors.text, fontWeight: '700', fontSize: 15 },
});
