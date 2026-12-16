'use client';

import { PageHeader } from '../../../components/portal-shell';
import { StudentList } from '../../../components/student-list';

export default function FindStudent() {
  return (
    <>
      <PageHeader
        title="Find elev"
        intro="Søg blandt alle skolens elever på navn, e-mail eller telefonnummer."
      />
      <StudentList
        mine={false}
        profileHref={(id) => `/korelaerer/elever/${id}`}
      />
    </>
  );
}
