import type { Progress } from '@campus-booking/shared';
import { RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { Card, InfoRow } from '@/components/card';
import { ProgressBar } from '@/components/progress-bar';
import { ErrorState, Loading } from '@/components/screen-state';
import { screenContent, scrollProps } from '@/constants/layout';
import { colors } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';

/**
 * The student's progress from GET /students/:id/progress. The API computes it from completed bookings
 * (the student_progress view), so the app only shows it.
 */
export default function ProgressScreen() {
  const { session } = useSession();
  const userId = session?.user.id ?? '';
  const progress = useApi<Progress>(`/students/${userId}/progress`);

  if (progress.state.status === 'loading') return <Loading />;
  if (progress.state.status === 'error')
    return (
      <ErrorState message={progress.state.message} onRetry={progress.retry} />
    );

  const p = progress.state.data;
  return (
    <ScrollView
      {...scrollProps}
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={progress.refreshing}
          onRefresh={progress.refresh}
        />
      }
    >
      <Text style={styles.title}>Hej {session?.user.firstName}</Text>
      <Card>
        <ProgressBar
          label="Kørsel (lektioner à 45 min)"
          done={p.driving.completed}
          goal={p.driving.goal}
        />
        <ProgressBar
          label="Teori (gennemførte hold)"
          done={p.theory.completed}
          goal={p.theory.goal}
        />
        <Text style={styles.note}>
          En almindelig køretime er 90 minutter og tæller som 2 lektioner.
        </Text>
      </Card>
      <Card>
        <InfoRow label="Kommende aftaler" value={String(p.upcoming)} />
        <InfoRow label="Udeblivelser" value={String(p.noShows)} />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface },
  content: screenContent,
  title: { color: colors.text, fontSize: 26, fontWeight: '800' },
  note: { color: colors.muted, fontSize: 13 },
});
