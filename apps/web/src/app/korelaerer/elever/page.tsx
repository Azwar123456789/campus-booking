'use client';

import { PageHeader } from '../../../components/portal-shell';
import { StudentList } from '../../../components/student-list';

export default function MyStudents() {
  return (
    <>
      <PageHeader
        title="Mine elever"
        intro="Elever, der har eller har haft lektioner hos dig. Klik for at se elevprofilen."
      />
      <StudentList mine profileHref={(id) => `/korelaerer/elever/${id}`} />
    </>
  );
}
