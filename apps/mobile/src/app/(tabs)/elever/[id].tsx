import type {
  Progress,
  StudentLesson,
  StudentProfile,
} from '@campus-booking/shared';
import {
  BOOKING_STATUS_LABELS,
  capitalizeFirst,
  dayLabel,
  gearLabel,
  time,
} from '@campus-booking/shared';
import { useLocalSearchParams } from 'expo-router';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Card, InfoRow } from '@/components/card';
import { ProgressBar } from '@/components/progress-bar';
import { ErrorState, Loading } from '@/components/screen-state';
import { screenContent, scrollProps } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';
import { useApi, useNowOnFocus } from '@/lib/use-api';

/**
 * Staff: one student's profile (GET /students/:id/profile and /progress). Contact details open the
 * phone or mail app. The full history with evaluations and direct booking is in the web portal.
 */
export default function StudentProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const profile = useApi<StudentProfile>(`/students/${id}/profile`);
  const progress = useApi<Progress>(`/students/${id}/progress`);
  const now = useNowOnFocus();

  if (profile.state.status === 'loading') return <Loading />;
  if (profile.state.status === 'error')
    return (
      <ErrorState message={profile.state.message} onRetry={profile.retry} />
    );
  const p = profile.state.data;
  const upcoming = p.lessons
    .filter(
      (l) =>
        l.bookingStatus === 'booked' && new Date(l.startsAt).getTime() > now,
    )
    .reverse();
  const earlier = p.lessons
    .filter((l) => !upcoming.includes(l) && l.bookingStatus !== 'cancelled')
    .slice(0, 10);
  const notes = p.lessons.filter((l) => l.instructorNote).slice(0, 5);

  return (
    <ScrollView
      {...scrollProps}
      style={styles.screen}
      contentContainerStyle={screenContent}
    >
      <Text style={styles.title}>
        {p.firstName} {p.lastName}
      </Text>
      <Card title="Kontakt">
        <Pressable
          accessibilityRole="link"
          onPress={() => void Linking.openURL(`mailto:${p.email}`)}
        >
          <InfoRow label="E-mail" value={p.email} />
        </Pressable>
        {p.phone ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(`tel:${p.phone}`)}
          >
            <InfoRow label="Telefon" value={p.phone} />
          </Pressable>
        ) : (
          <InfoRow label="Telefon" value="–" />
        )}
        <InfoRow label="Kategori" value={p.licenseCategory ?? '–'} />
        <InfoRow label="Status" value={p.isActive ? 'Aktiv' : 'Stoppet'} />
      </Card>
      <Card title="Fremskridt">
        {progress.state.status === 'ready' ? (
          <>
            <ProgressBar
              label="Køretimer (lektioner)"
              done={progress.state.data.driving.completed}
              goal={progress.state.data.driving.goal}
            />
            <ProgressBar
              label="Teori"
              done={progress.state.data.theory.completed}
              goal={progress.state.data.theory.goal}
            />
            <InfoRow
              label="Udeblivelser"
              value={String(progress.state.data.noShows)}
            />
          </>
        ) : (
          <Text style={styles.muted}>
            {progress.state.status === 'error'
              ? progress.state.message
              : 'Indlæser …'}
          </Text>
        )}
      </Card>
      <Card title={`Kommende (${upcoming.length})`}>
        <Lessons lessons={upcoming} empty="Ingen kommende lektioner." />
      </Card>
      <Card title="Seneste lektioner">
        <Lessons lessons={earlier} empty="Ingen lektioner endnu." />
      </Card>
      <Card title="Noter">
        {notes.length === 0 ? (
          <Text style={styles.muted}>Ingen noter endnu.</Text>
        ) : (
          notes.map((l) => (
            <View key={l.bookingId} style={styles.note}>
              <Text style={styles.muted}>
                {capitalizeFirst(dayLabel(l.startsAt))} ·{' '}
                {l.instructor.firstName}
              </Text>
              <Text style={styles.text}>“{l.instructorNote}”</Text>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}

function Lessons({
  lessons,
  empty,
}: {
  lessons: StudentLesson[];
  empty: string;
}) {
  if (lessons.length === 0) return <Text style={styles.muted}>{empty}</Text>;
  return (
    <View style={styles.lessons}>
      {lessons.map((l) => (
        <View key={l.bookingId} style={styles.lesson}>
          <Text style={styles.text}>
            {capitalizeFirst(dayLabel(l.startsAt))} {time(l.startsAt)}
          </Text>
          <Text style={styles.muted}>
            {[
              l.type === 'driving' ? 'Køretime' : 'Teori',
              gearLabel(l.transmission),
              l.lessonStatus === 'cancelled'
                ? 'Aflyst'
                : BOOKING_STATUS_LABELS[l.bookingStatus],
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface },
  title: { color: colors.text, fontSize: 26, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: 14 },
  text: { color: colors.text, fontSize: 15 },
  note: { gap: 2 },
  lessons: { gap: spacing.sm },
  lesson: { gap: 2 },
});
