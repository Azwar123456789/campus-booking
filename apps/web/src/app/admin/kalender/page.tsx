'use client';

import { useState } from 'react';
import { PageHeader } from '../../../components/portal-shell';
import { StaffCalendar } from '../../../components/staff-calendar';
import { input } from '../../../components/ui';
import { useApi } from '../../../lib/api';
import type { Instructor } from '../../../lib/types';

export default function AdminCalendar() {
  const instructors = useApi<Instructor[]>('/instructors');
  const [instructorId, setInstructorId] = useState('');
  return (
    <>
      <PageHeader
        title="Kalender"
        intro="Alle kørelæreres uger. Vælg en kørelærer for at se én kalender ad gangen."
        actions={
          <select
            className={`${input} w-auto`}
            value={instructorId}
            onChange={(e) => setInstructorId(e.target.value)}
            aria-label="Kørelærer"
          >
            <option value="">Alle kørelærere</option>
            {(instructors.data ?? []).map((i) => (
              <option key={i.id} value={i.id}>
                {i.firstName} {i.lastName}
              </option>
            ))}
          </select>
        }
      />
      <StaffCalendar
        instructorId={instructorId || undefined}
        showInstructor={!instructorId}
      />
    </>
  );
}
