import type { CalendarLesson } from '@campus-booking/shared';
import {
  capitalizeFirst,
  dayLabel,
  gearLabel,
  time,
} from '@campus-booking/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { EmptyState, ErrorState, Loading } from '@/components/screen-state';
import {
  addDays,
  sameDay,
  startOfDay,
  startOfWeek,
  WEEKDAYS,
} from '@/components/staff/dates';
import {
  KIND_COLORS,
  KIND_LABELS,
  kindOf,
} from '@/components/staff/lesson-kind';
import { MIN_TOUCH, screenContent, scrollProps } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';

/**
 * Staff calendar on the phone: a week strip to pick a day, arrows between weeks and "I dag". One request
 * per week to the same calendar endpoint as the web portal (own lessons; admins see everyone's).
 */
export default function CalendarScreen() {
  const { session } = useSession();
  const [today] = useState(() => startOfDay(new Date()));
  const [day, setDay] = useState(today);
  const week = startOfWeek(day);
  const query = new URLSearchParams({
    from: week.toISOString(),
    to: addDays(week, 7).toISOString(),
  }).toString();
  const calendar = useApi<CalendarLesson[]>(`/lessons/calendar?${query}`);
  const isAdmin = session?.user.role === 'admin';

  const lessons =
    calendar.state.status === 'ready'
      ? calendar.state.data
          .filter((l) => sameDay(new Date(l.startsAt), day))
          .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      : [];
  const countOn = (d: Date) =>
    calendar.state.status === 'ready'
      ? calendar.state.data.filter(
          (l) => l.status !== 'cancelled' && sameDay(new Date(l.startsAt), d),
        ).length
      : 0;

  const header = (
    <View style={styles.header}>
      <View style={styles.weekNav}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Forrige uge"
          onPress={() => setDay(addDays(day, -7))}
          style={styles.arrow}
        >
          <Text style={styles.arrowText}>‹</Text>
        </Pressable>
        <Text style={styles.weekTitle}>
          {week.getDate()}/{week.getMonth() + 1} – {addDays(week, 6).getDate()}/
          {addDays(week, 6).getMonth() + 1}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Næste uge"
          onPress={() => setDay(addDays(day, 7))}
          style={styles.arrow}
        >
          <Text style={styles.arrowText}>›</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setDay(today)}
          style={styles.todayButton}
        >
          <Text style={styles.todayText}>I dag</Text>
        </Pressable>
      </View>
      <View style={styles.strip}>
        {Array.from({ length: 7 }, (_, i) => addDays(week, i)).map((d, i) => {
          const selected = sameDay(d, day);
          const n = countOn(d);
          return (
            <Pressable
              key={d.toISOString()}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => setDay(d)}
              style={[styles.dayCell, selected && styles.daySelected]}
            >
              <Text style={[styles.dayName, selected && styles.onBrand]}>
                {WEEKDAYS[i]}
              </Text>
              <Text
                style={[
                  styles.dayNumber,
                  sameDay(d, today) && styles.todayNumber,
                  selected && styles.onBrand,
                ]}
              >
                {d.getDate()}
              </Text>
              <Text style={[styles.dayCount, selected && styles.onBrand]}>
                {n > 0 ? n : ' '}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.dayTitle}>
        {capitalizeFirst(dayLabel(day.toISOString()))}
      </Text>
    </View>
  );

  if (calendar.state.status === 'error')
    return (
      <ErrorState message={calendar.state.message} onRetry={calendar.retry} />
    );

  return (
    <FlatList
      {...scrollProps}
      style={styles.list}
      contentContainerStyle={styles.content}
      data={lessons}
      keyExtractor={(l) => l.id}
      ListHeaderComponent={header}
      refreshing={calendar.refreshing}
      onRefresh={calendar.refresh}
      renderItem={({ item }) => {
        const kind = kindOf(item);
        const c = KIND_COLORS[kind];
        const who =
          item.type === 'theory'
            ? `${item.participants.length}/${item.capacity} deltagere`
            : item.participants[0]
              ? `${item.participants[0].student.firstName} ${item.participants[0].student.lastName}`
              : 'Ingen elev';
        return (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/kalender/[id]',
                params: { id: item.id, startsAt: item.startsAt },
              })
            }
            style={[styles.item, { borderLeftColor: c.fg }]}
          >
            <Text style={styles.time}>
              {time(item.startsAt)}–{time(item.endsAt)}
            </Text>
            <View style={styles.itemBody}>
              <Text
                style={[styles.who, kind === 'cancelled' && styles.struck]}
                numberOfLines={1}
              >
                {who}
              </Text>
              <Text style={styles.muted} numberOfLines={1}>
                {[
                  isAdmin ? item.instructor.firstName : null,
                  gearLabel(
                    item.participants[0]?.transmission ?? item.transmission,
                  ),
                  item.location,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
            <Text style={[styles.kind, { backgroundColor: c.bg, color: c.fg }]}>
              {KIND_LABELS[kind]}
            </Text>
          </Pressable>
        );
      }}
      ListEmptyComponent={
        calendar.state.status === 'loading' ? (
          <Loading />
        ) : (
          <EmptyState
            title="Ingen lektioner"
            text="Der er ingen lektioner denne dag."
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.surface },
  content: { ...screenContent, gap: spacing.sm },
  header: { gap: spacing.sm },
  weekNav: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  arrow: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowText: { color: colors.brand, fontSize: 28, fontWeight: '700' },
  weekTitle: {
    flex: 1,
    textAlign: 'center',
    color: colors.text,
    fontWeight: '700',
    fontSize: 16,
  },
  todayButton: {
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: colors.cta,
  },
  todayText: { color: colors.brand, fontWeight: '700' },
  strip: { flexDirection: 'row', gap: 4 },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    minHeight: MIN_TOUCH,
  },
  daySelected: { backgroundColor: colors.brand, borderColor: colors.brand },
  dayName: { color: colors.muted, fontSize: 12 },
  dayNumber: { color: colors.text, fontSize: 17, fontWeight: '700' },
  todayNumber: { textDecorationLine: 'underline' },
  dayCount: { color: colors.brand, fontSize: 11, fontWeight: '700' },
  onBrand: { color: '#ffffff' },
  dayTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginTop: spacing.sm,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderLeftWidth: 5,
    borderRadius: 12,
    padding: spacing.md,
    minHeight: MIN_TOUCH,
  },
  time: { color: colors.brand, fontWeight: '700', width: 92 },
  itemBody: { flex: 1, gap: 2 },
  who: { color: colors.text, fontWeight: '700', fontSize: 15 },
  struck: { textDecorationLine: 'line-through' },
  muted: { color: colors.muted, fontSize: 13 },
  kind: {
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
