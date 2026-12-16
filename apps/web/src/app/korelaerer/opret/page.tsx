'use client';

import type { StudentProfile } from '@campus-booking/shared';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { NewLesson } from '../../../components/new-lesson';
import { PageHeader } from '../../../components/portal-shell';
import { Card } from '../../../components/ui';
import { useApi } from '../../../lib/api';

export default function CreateSlots() {
  return (
    <>
      <PageHeader
        title="Opret køretid"
        intro="Opret en ledig tid, som eleverne selv kan booke, gentag den ugentligt, eller book den direkte til en elev. En almindelig køretime er 90 minutter."
      />
      <Card>
        {/* useSearchParams needs a Suspense boundary in the App Router. */}
        <Suspense fallback={<p className="text-sm text-muted">Indlæser …</p>}>
          <Form />
        </Suspense>
      </Card>
    </>
  );
}

/** ?elev=<id> (from a student's profile) starts with that student chosen. */
function Form() {
  const studentId = useSearchParams().get('elev');
  const student = useApi<StudentProfile>(
    studentId ? `/students/${studentId}/profile` : null,
  );
  if (studentId && !student.data && !student.error)
    return <p className="text-sm text-muted">Indlæser …</p>;
  return (
    <NewLesson
      key={student.data?.id ?? 'none'}
      type="driving"
      onCreated={() => undefined}
      initialStudent={student.data ?? null}
    />
  );
}
