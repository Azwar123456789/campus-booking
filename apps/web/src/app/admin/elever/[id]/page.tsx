'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  PageHeader,
  useCurrentSession,
} from '../../../../components/portal-shell';
import { StudentProfileView } from '../../../../components/student-profile';

export default function AdminStudentPage() {
  const { id } = useParams<{ id: string }>();
  const session = useCurrentSession();
  return (
    <>
      <PageHeader
        title="Elevprofil"
        actions={
          <Link href="/admin/elever" className="text-sm text-brand underline">
            ← Elever
          </Link>
        }
      />
      <StudentProfileView
        studentId={id}
        ownSlotsOnly={false}
        myId={session.user.id}
      />
    </>
  );
}
