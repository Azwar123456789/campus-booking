'use client';

import { PageHeader } from '../../../components/portal-shell';
import { NewSlotLink, StaffCalendar } from '../../../components/staff-calendar';

export default function InstructorCalendar() {
  return (
    <>
      <PageHeader
        title="Min kalender"
        intro="Klik på en tid for at se eleven, registrere fremmøde, evaluere, redigere eller aflyse."
        actions={<NewSlotLink href="/korelaerer/opret" />}
      />
      <StaffCalendar showInstructor={false} />
    </>
  );
}
