import type { LessonView, Page } from '@campus-booking/shared';
import { capitalizeFirst, dayLabel, time } from '@campus-booking/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { TypeBadge } from '@/components/booking-card';
import { Notice } from '@/components/notice';
import { EmptyState, ErrorState, Loading } from '@/components/screen-state';
import { SuccessModal } from '@/components/success-modal';
import { MIN_TOUCH, screenContent, scrollProps } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';
import { api, errorText } from '@/lib/api';
import { useApi } from '@/lib/use-api';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Theory classes with free seats in the next 6 weeks. Signing up is two taps ("Tilmeld", then
 * "Bekræft"), and the success dialog only shows after the API has confirmed the booking.
 */
export default function TheoryScreen() {
  const [period] = useState(() => {
    const from = new Date(Date.now() + 60 * 60 * 1000);
    return {
      from: from.toISOString(),
      to: new Date(from.getTime() + 42 * DAY_MS).toISOString(),
    };
  });
  const query = new URLSearchParams({
    type: 'theory',
    onlyAvailable: 'true',
    limit: '30',
    ...period,
  }).toString();
  const classes = useApi<Page<LessonView>>(`/lessons?${query}`);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [joined, setJoined] = useState<LessonView | null>(null);

  async function join(l: LessonView) {
    setBusy(true);
    try {
      await api(`/lessons/${l.id}/bookings`, { method: 'POST', body: {} });
      setError(null);
      setJoined(l);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      setConfirmId(null);
    }
    await classes.reload();
  }

  if (classes.state.status === 'loading') return <Loading />;
  if (classes.state.status === 'error')
    return (
      <ErrorState message={classes.state.message} onRetry={classes.retry} />
    );

  return (
    <FlatList
      {...scrollProps}
      style={styles.list}
      contentContainerStyle={styles.content}
      data={classes.state.data.items}
      keyExtractor={(l) => l.id}
      refreshing={classes.refreshing}
      onRefresh={classes.refresh}
      ListHeaderComponent={
        <View style={styles.header}>
          <SuccessModal
            visible={!!joined}
            title="Du er tilmeldt teori"
            text={
              joined
                ? `${capitalizeFirst(dayLabel(joined.startsAt))} kl. ${time(joined.startsAt)}`
                : undefined
            }
            onClose={() => {
              setJoined(null);
              router.navigate('/bookinger');
            }}
          />
          {error && <Notice kind="error" text={error} />}
        </View>
      }
      renderItem={({ item }) => (
        <View style={styles.card}>
          <TypeBadge type="theory" />
          <Text style={styles.when}>
            {capitalizeFirst(dayLabel(item.startsAt))} · {time(item.startsAt)}–
            {time(item.endsAt)}
          </Text>
          <Text style={styles.muted}>
            {[
              item.location,
              `${item.instructor.firstName}`,
              `${item.seatsLeft} ledige pladser`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          {confirmId === item.id ? (
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setConfirmId(null)}
                disabled={busy}
                style={styles.textButton}
              >
                <Text style={styles.link}>Fortryd</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => void join(item)}
                disabled={busy}
                style={styles.primary}
              >
                <Text style={styles.primaryText}>
                  {busy ? 'Tilmelder…' : 'Bekræft tilmelding'}
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.actions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setConfirmId(item.id)}
                style={styles.primary}
              >
                <Text style={styles.primaryText}>Tilmeld</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
      ListEmptyComponent={
        <EmptyState
          title="Ingen ledige teorihold"
          text="Der er ingen teorihold med ledige pladser de næste 6 uger."
        />
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { backgroundColor: colors.surface },
  content: { ...screenContent, gap: spacing.sm },
  header: { gap: spacing.sm },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 12,
    padding: spacing.md,
    gap: spacing.xs,
  },
  when: { color: colors.text, fontSize: 17, fontWeight: '700' },
  muted: { color: colors.muted, fontSize: 14 },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  textButton: { minHeight: MIN_TOUCH, justifyContent: 'center' },
  link: { color: colors.brand, fontSize: 15, fontWeight: '600' },
  primary: {
    backgroundColor: colors.cta,
    borderRadius: 8,
    paddingHorizontal: 16,
    minHeight: MIN_TOUCH,
    justifyContent: 'center',
  },
  primaryText: { color: colors.brand, fontWeight: '700' },
});
