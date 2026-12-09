import type { Progress } from '@campus-booking/shared';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Button } from '@/components/button';
import { ProgressBar } from '@/components/progress-bar';
import { ErrorState, Loading } from '@/components/screen-state';
import { screenContent, scrollProps } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';
import { useSession } from '@/lib/session';
import { useApi } from '@/lib/use-api';

/**
 * The student's progress from GET /students/:id/progress. The API computes it from completed bookings
 * (the student_progress view), so the app only shows it.
 */
export default function ProgressScreen() {
  const { session, signOut } = useSession();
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
      <View style={styles.card}>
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
      </View>
      <View style={styles.card}>
        <Fact label="Kommende aftaler" value={String(p.upcoming)} />
        <Fact label="Udeblivelser" value={String(p.noShows)} />
      </View>
      {/* Log out lives here, not in the header: one clear place, away from the status bar and the
          development tools that Expo Go draws in the top corner. */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Konto</Text>
        <Text style={styles.account}>
          {session?.user.firstName} {session?.user.lastName}
          {'\n'}
          {session?.user.email}
        </Text>
        <Button title="Log ud" variant="secondary" onPress={() => signOut()} />
      </View>
    </ScrollView>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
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
    padding: spacing.md,
    gap: spacing.md,
  },
  note: { color: colors.muted, fontSize: 13 },
  cardTitle: { color: colors.text, fontSize: 17, fontWeight: '700' },
  account: { color: colors.muted, fontSize: 15, lineHeight: 22 },
  fact: { flexDirection: 'row', justifyContent: 'space-between' },
  factLabel: { color: colors.muted, fontSize: 15 },
  factValue: { color: colors.text, fontSize: 15, fontWeight: '700' },
});
