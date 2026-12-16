import type { CreatedLesson } from '@campus-booking/shared';
import { capitalizeFirst, dayLabel, time } from '@campus-booking/shared';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { Card } from '@/components/card';
import { Notice } from '@/components/notice';
import {
  type LessonFormValue,
  LessonForm,
} from '@/components/staff/lesson-form';
import {
  type PickedStudent,
  StudentSearch,
} from '@/components/staff/student-search';
import { SuccessModal } from '@/components/success-modal';
import { screenContent, scrollProps } from '@/constants/layout';
import { colors } from '@/constants/theme';
import { api, errorText } from '@/lib/api';

/**
 * Staff: create a free driving lesson, or create it and book it directly for a student (POST /lessons
 * with studentId: one transaction, the same endpoint and rules as the web portal).
 */
export default function CreateLessonScreen() {
  const [student, setStudent] = useState<PickedStudent | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedLesson | null>(null);
  // A new key empties the form after a successful create.
  const [formKey, setFormKey] = useState(0);

  async function create(value: LessonFormValue) {
    setBusy(true);
    try {
      const lesson = await api<CreatedLesson>('/lessons', {
        method: 'POST',
        body: {
          type: 'driving',
          capacity: 1,
          startsAt: value.startsAt,
          endsAt: value.endsAt,
          transmission: value.transmission,
          ...(value.location ? { location: value.location } : {}),
          ...(student ? { studentId: student.id } : {}),
        },
      });
      setError(null);
      setCreated(lesson);
      setStudent(null);
      setFormKey((k) => k + 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      {...scrollProps}
      style={styles.screen}
      contentContainerStyle={screenContent}
      keyboardShouldPersistTaps="handled"
    >
      <SuccessModal
        visible={!!created}
        title={
          created?.bookedFor
            ? 'Tiden er oprettet og booket'
            : 'Tiden er oprettet'
        }
        text={
          created
            ? `${capitalizeFirst(dayLabel(created.startsAt))} kl. ${time(created.startsAt)}${
                created.bookedFor
                  ? ` er booket til ${created.bookedFor.firstName} ${created.bookedFor.lastName}.`
                  : '. Eleverne kan nu booke den.'
              }`
            : undefined
        }
        onClose={() => setCreated(null)}
      />
      <Card title="Book direkte til en elev (valgfrit)">
        <StudentSearch value={student} onChange={setStudent} />
      </Card>
      <Card title="Tid">
        <LessonForm
          key={formKey}
          allowBoth={!student}
          submitLabel={
            student
              ? `Opret og book til ${student.firstName}`
              : 'Opret ledig tid'
          }
          busy={busy}
          onSubmit={(v) => void create(v)}
        />
        {error && <Notice kind="error" text={error} />}
      </Card>
      <Text style={styles.note}>
        Elever kan selv booke tider med start fra kl. 08.00 til 17.00. Når du
        booker direkte til en elev, gælder de grænser ikke, men tiden må ikke
        overlappe elevens eller dine andre tider.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.surface },
  note: { color: colors.muted, fontSize: 13 },
});
