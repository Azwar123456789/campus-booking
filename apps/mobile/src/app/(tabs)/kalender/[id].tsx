import type {
  Area,
  CalendarLesson,
  Participant,
  Transmission,
} from '@campus-booking/shared';
import {
  BOOKING_STATUS_LABELS,
  capitalizeFirst,
  dayLabel,
  EVALUATION_SCALE,
  gearLabel,
  lessonUnits,
  minutes,
  time,
} from '@campus-booking/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Button } from '@/components/button';
import { Card, InfoRow } from '@/components/card';
import { Chip } from '@/components/filters';
import { Notice } from '@/components/notice';
import { ErrorState, Loading } from '@/components/screen-state';
import { addDays, startOfDay } from '@/components/staff/dates';
import {
  KIND_COLORS,
  KIND_LABELS,
  kindOf,
} from '@/components/staff/lesson-kind';
import {
  type LessonFormValue,
  LessonForm,
} from '@/components/staff/lesson-form';
import {
  type PickedStudent,
  StudentSearch,
} from '@/components/staff/student-search';
import { SuccessModal } from '@/components/success-modal';
import { MIN_TOUCH, screenContent, scrollProps } from '@/constants/layout';
import { colors, spacing } from '@/constants/theme';
import { api, errorText } from '@/lib/api';
import { useApi, useNowOnFocus } from '@/lib/use-api';

/**
 * One lesson for staff, with the actions that fit its state, all through the same endpoints as the web
 * portal: book a free lesson for a student, change or cancel it, register attendance after the start,
 * and evaluate (smileys and comment) after completion.
 */
export default function LessonScreen() {
  const { id, startsAt } = useLocalSearchParams<{
    id: string;
    startsAt: string;
  }>();
  const day = startOfDay(new Date(startsAt));
  const query = new URLSearchParams({
    from: day.toISOString(),
    to: addDays(day, 1).toISOString(),
  }).toString();
  const calendar = useApi<CalendarLesson[]>(`/lessons/calendar?${query}`);
  const now = useNowOnFocus();
  const [success, setSuccess] = useState<{
    title: string;
    text?: string;
  } | null>(null);

  if (calendar.state.status === 'loading') return <Loading />;
  if (calendar.state.status === 'error')
    return (
      <ErrorState message={calendar.state.message} onRetry={calendar.retry} />
    );
  const lesson = calendar.state.data.find((l) => l.id === id);
  if (!lesson)
    return (
      <ErrorState
        message="Lektionen findes ikke længere."
        onRetry={calendar.retry}
      />
    );

  const kind = kindOf(lesson);
  const started = new Date(lesson.startsAt).getTime() <= now;
  const done = (title: string, text?: string) => {
    setSuccess({ title, text });
    void calendar.reload();
  };

  return (
    <ScrollView
      {...scrollProps}
      style={styles.screen}
      contentContainerStyle={screenContent}
      keyboardShouldPersistTaps="handled"
    >
      <SuccessModal
        visible={!!success}
        title={success?.title ?? ''}
        text={success?.text}
        onClose={() => setSuccess(null)}
      />
      <Card>
        <Text
          style={[
            styles.kind,
            {
              backgroundColor: KIND_COLORS[kind].bg,
              color: KIND_COLORS[kind].fg,
            },
          ]}
        >
          {KIND_LABELS[kind]}
        </Text>
        <Text style={styles.title}>
          {capitalizeFirst(dayLabel(lesson.startsAt))} · {time(lesson.startsAt)}
          –{time(lesson.endsAt)}
        </Text>
        <InfoRow
          label="Type"
          value={
            lesson.type === 'driving'
              ? `Køretime, ${minutes(lesson.startsAt, lesson.endsAt)} min (${lessonUnits(lesson.startsAt, lesson.endsAt)} lekt.)`
              : `Teori, ${lesson.participants.length}/${lesson.capacity}`
          }
        />
        <InfoRow
          label="Kørelærer"
          value={`${lesson.instructor.firstName} ${lesson.instructor.lastName}`}
        />
        {lesson.transmission && (
          <InfoRow label="Gear" value={gearLabel(lesson.transmission)} />
        )}
        {lesson.location && (
          <InfoRow label="Mødested" value={lesson.location} />
        )}
      </Card>

      <Card title={lesson.type === 'theory' ? 'Deltagere' : 'Elev'}>
        {lesson.participants.length === 0 ? (
          <Text style={styles.muted}>Ingen elev booket.</Text>
        ) : (
          lesson.participants.map((p) => (
            <Pressable
              key={p.bookingId}
              accessibilityRole="link"
              onPress={() =>
                router.push({
                  pathname: '/elever/[id]',
                  params: { id: p.student.id },
                })
              }
              style={styles.participant}
            >
              <Text style={styles.link}>
                {p.student.firstName} {p.student.lastName} ›
              </Text>
              <Text style={styles.muted}>
                {[BOOKING_STATUS_LABELS[p.status], gearLabel(p.transmission)]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </Pressable>
          ))
        )}
      </Card>

      {lesson.status === 'scheduled' &&
        !started &&
        lesson.participants.length === 0 &&
        lesson.type === 'driving' && (
          <BookForStudent lesson={lesson} onDone={done} />
        )}
      {lesson.status === 'scheduled' &&
        !started &&
        lesson.participants.length === 0 && (
          <EditLesson lesson={lesson} onDone={done} />
        )}
      {lesson.status === 'scheduled' && started && (
        <Attendance lesson={lesson} onDone={done} />
      )}
      {lesson.status === 'completed' && lesson.type === 'driving' && (
        <Evaluations lessonId={lesson.id} onDone={done} />
      )}
      {lesson.status === 'scheduled' && !started && (
        <CancelLesson lesson={lesson} onDone={done} />
      )}
    </ScrollView>
  );
}

type Done = (title: string, text?: string) => void;

function BookForStudent({
  lesson,
  onDone,
}: {
  lesson: CalendarLesson;
  onDone: Done;
}) {
  const [student, setStudent] = useState<PickedStudent | null>(null);
  const [gear, setGear] = useState<Transmission>('manual');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function book() {
    if (!student) return;
    setBusy(true);
    try {
      await api(`/lessons/${lesson.id}/bookings`, {
        method: 'POST',
        body: {
          studentId: student.id,
          ...(lesson.transmission === 'both' ? { transmission: gear } : {}),
        },
      });
      setError(null);
      onDone(
        'Tiden er booket',
        `Booket til ${student.firstName} ${student.lastName}.`,
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Book tiden til en elev">
      <StudentSearch value={student} onChange={setStudent} />
      {student && lesson.transmission === 'both' && (
        <View style={styles.row}>
          <Chip
            label="Manuelt"
            selected={gear === 'manual'}
            onPress={() => setGear('manual')}
          />
          <Chip
            label="Automatisk"
            selected={gear === 'automatic'}
            onPress={() => setGear('automatic')}
          />
        </View>
      )}
      {error && <Notice kind="error" text={error} />}
      {student && (
        <Button
          title={`Book til ${student.firstName}`}
          onPress={() => void book()}
          busy={busy}
        />
      )}
    </Card>
  );
}

function EditLesson({
  lesson,
  onDone,
}: {
  lesson: CalendarLesson;
  onDone: Done;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save(value: LessonFormValue) {
    setBusy(true);
    try {
      const saved = await api<{ startsAt: string }>(`/lessons/${lesson.id}`, {
        method: 'PATCH',
        body: {
          startsAt: value.startsAt,
          endsAt: value.endsAt,
          location: value.location,
          ...(lesson.type === 'driving'
            ? { transmission: value.transmission }
            : {}),
        },
      });
      setError(null);
      setOpen(false);
      // The lesson may have moved to another day: the screen loads that day instead.
      router.setParams({ startsAt: saved.startsAt });
      onDone(
        'Tiden er ændret',
        `${capitalizeFirst(dayLabel(saved.startsAt))} kl. ${time(saved.startsAt)}`,
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Redigér tiden">
      {open ? (
        <>
          <LessonForm
            initial={lesson}
            submitLabel="Gem ændringer"
            busy={busy}
            onSubmit={(v) => void save(v)}
          />
          {error && <Notice kind="error" text={error} />}
        </>
      ) : (
        <Button
          title="Redigér"
          variant="secondary"
          onPress={() => setOpen(true)}
        />
      )}
    </Card>
  );
}

function CancelLesson({
  lesson,
  onDone,
}: {
  lesson: CalendarLesson;
  onDone: Done;
}) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setBusy(true);
    try {
      const result = await api<{ cancelledBookings: number }>(
        `/lessons/${lesson.id}/cancellation`,
        { method: 'POST' },
      );
      setError(null);
      onDone(
        'Lektionen er aflyst',
        result.cancelledBookings > 0
          ? `${result.cancelledBookings} booking(er) er aflyst sammen med lektionen.`
          : 'Tiden kan ikke længere bookes.',
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <Card title="Aflys">
      {lesson.participants.length > 0 && (
        <Text style={styles.muted}>
          Elevens booking bliver aflyst sammen med lektionen.
        </Text>
      )}
      {error && <Notice kind="error" text={error} />}
      {confirming ? (
        <View style={styles.row}>
          <View style={styles.flex}>
            <Button
              title="Fortryd"
              variant="secondary"
              onPress={() => setConfirming(false)}
            />
          </View>
          <View style={styles.flex}>
            <Button
              title="Ja, aflys"
              variant="danger"
              onPress={() => void cancel()}
              busy={busy}
            />
          </View>
        </View>
      ) : (
        <Button
          title="Aflys lektionen"
          variant="danger"
          onPress={() => setConfirming(true)}
        />
      )}
    </Card>
  );
}

function Attendance({
  lesson,
  onDone,
}: {
  lesson: CalendarLesson;
  onDone: Done;
}) {
  const [noShow, setNoShow] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const booked = lesson.participants.filter((p) => p.status === 'booked');

  async function complete() {
    setBusy(true);
    try {
      await api(`/lessons/${lesson.id}/completion`, {
        method: 'POST',
        body: { noShowStudentIds: noShow },
      });
      setError(null);
      onDone(
        'Lektionen er registreret',
        noShow.length > 0
          ? `Gennemført. ${noShow.length} elev(er) registreret som udeblevet.`
          : 'Gennemført. Du kan nu evaluere.',
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="Fremmøde">
      {booked.length === 0 ? (
        <Text style={styles.muted}>Ingen elever booket.</Text>
      ) : (
        booked.map((p) => {
          const absent = noShow.includes(p.student.id);
          return (
            <View key={p.bookingId} style={styles.attendance}>
              <Text style={styles.name}>
                {p.student.firstName} {p.student.lastName}
              </Text>
              <Chip
                label={absent ? 'Udeblev' : 'Mødt'}
                selected={absent}
                onPress={() =>
                  setNoShow((list) =>
                    absent
                      ? list.filter((x) => x !== p.student.id)
                      : [...list, p.student.id],
                  )
                }
              />
            </View>
          );
        })
      )}
      {error && <Notice kind="error" text={error} />}
      <Button
        title="Registrér gennemført"
        onPress={() => void complete()}
        busy={busy}
        disabled={booked.length === 0}
      />
    </Card>
  );
}

function Evaluations({ lessonId, onDone }: { lessonId: string; onDone: Done }) {
  const participants = useApi<Participant[]>(
    `/lessons/${lessonId}/participants`,
  );
  const areas = useApi<Area[]>('/evaluation-areas');
  if (participants.state.status !== 'ready' || areas.state.status !== 'ready')
    return (
      <Card title="Evaluering">
        <Text style={styles.muted}>
          {participants.state.status === 'error'
            ? participants.state.message
            : areas.state.status === 'error'
              ? areas.state.message
              : 'Indlæser …'}
        </Text>
      </Card>
    );
  const completed = participants.state.data.filter(
    (p) => p.status === 'completed',
  );
  if (completed.length === 0) return null;
  const list = areas.state.data;
  return (
    <>
      {completed.map((p) => (
        <EvaluationForm
          key={p.bookingId}
          participant={p}
          areas={list}
          onDone={onDone}
        />
      ))}
    </>
  );
}

function EvaluationForm({
  participant,
  areas,
  onDone,
}: {
  participant: Participant;
  areas: Area[];
  onDone: Done;
}) {
  const [scores, setScores] = useState<Record<string, number>>({});
  const [comment, setComment] = useState(participant.instructorNote ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const complete = areas.every((a) => scores[a.id]);

  async function save() {
    setBusy(true);
    try {
      await api(`/bookings/${participant.bookingId}/evaluation`, {
        method: 'PUT',
        body: {
          scores: areas.map((a) => ({ areaId: a.id, score: scores[a.id] })),
          ...(comment.trim() ? { comment: comment.trim() } : {}),
        },
      });
      setError(null);
      onDone(
        'Evalueringen er gemt',
        'Eleven kan nu se evalueringen og din kommentar.',
      );
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      title={`Evaluering: ${participant.student.firstName} ${participant.student.lastName}`}
    >
      {areas.map((a) => (
        <View key={a.id} style={styles.area}>
          <Text style={styles.name}>{a.name}</Text>
          <View style={styles.smileys}>
            {EVALUATION_SCALE.map((s) => (
              <Pressable
                key={s.score}
                accessibilityRole="button"
                accessibilityLabel={`${a.name}: ${s.label}`}
                accessibilityState={{ selected: scores[a.id] === s.score }}
                onPress={() => setScores((x) => ({ ...x, [a.id]: s.score }))}
                style={[
                  styles.smiley,
                  scores[a.id] === s.score && styles.smileySelected,
                ]}
              >
                <Text style={styles.emoji}>{s.emoji}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
      <TextInput
        style={styles.input}
        value={comment}
        onChangeText={setComment}
        placeholder="Note og kommentar til eleven (valgfri)"
        multiline
        maxLength={1000}
        accessibilityLabel="Kommentar"
      />
      {error && <Notice kind="error" text={error} />}
      <Button
        title="Gem evaluering"
        onPress={() => void save()}
        busy={busy}
        disabled={!complete}
      />
      {!complete && (
        <Text style={styles.muted}>Giv en smiley for hvert område.</Text>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface },
  title: { color: colors.text, fontSize: 20, fontWeight: '800' },
  kind: {
    alignSelf: 'flex-start',
    fontSize: 12,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
  muted: { color: colors.muted, fontSize: 14 },
  link: { color: colors.brand, fontWeight: '700', fontSize: 16 },
  name: { color: colors.text, fontWeight: '600', fontSize: 15, flexShrink: 1 },
  participant: { minHeight: MIN_TOUCH, justifyContent: 'center', gap: 2 },
  row: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  flex: { flex: 1 },
  attendance: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  area: { gap: spacing.xs },
  smileys: { flexDirection: 'row', gap: spacing.xs },
  smiley: {
    flex: 1,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderColor: colors.line,
    borderWidth: 1,
    backgroundColor: colors.card,
  },
  smileySelected: { backgroundColor: colors.cta, borderColor: colors.cta },
  emoji: { fontSize: 24 },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: colors.text,
    minHeight: 80,
    textAlignVertical: 'top',
  },
});
