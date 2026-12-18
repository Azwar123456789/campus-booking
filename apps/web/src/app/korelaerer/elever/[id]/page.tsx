'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  PageHeader,
  useCurrentSession,
} from '../../../../components/portal-shell';
import { StudentProfileView } from '../../../../components/student-profile';

export default function StudentPage() {
  const { id } = useParams<{ id: string }>();
  const session = useCurrentSession();
  return (
    <>
      <PageHeader
        title="Elevprofil"
        actions={
          <Link
            href="/korelaerer/elever"
            className="text-sm text-brand underline"
          >
            ← Mine elever
          </Link>
        }
      />
      <StudentProfileView
        studentId={id}
        ownSlotsOnly
        myId={session.user.id}
        createHref={`/korelaerer/opret?elev=${id}`}
      />
    </>
  );
}
