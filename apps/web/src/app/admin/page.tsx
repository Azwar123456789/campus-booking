'use client';

import { PageHeader } from '../../components/portal-shell';
import { Notice } from '../../components/ui';
import { useApi } from '../../lib/api';

interface Overview {
  students: { active: number; inactive: number };
  instructors: number;
  next7Days: {
    drivingSlots: number;
    drivingBooked: number;
    occupancyPct: number;
  };
  last30Days: {
    completed: number;
    noShows: number;
    cancelledByStudent: number;
    cancelledBySchool: number;
  };
  evaluations: { total: number; last30Days: number };
  studentsFinishedDriving: number;
}

export default function AdminOverview() {
  return (
    <>
      <PageHeader
        title="Overblik"
        intro="Nøgletal for køreskolen, beregnet direkte i databasen."
      />
      <OverviewTab />
    </>
  );
}

function Stat({
  label,
  value,
  note,
}: {
  label: string;
  value: string | number;
  note?: string;
}) {
  return (
    <div className="rounded-xl border border-line bg-white p-4 shadow-sm">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-3xl font-semibold">{value}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}

function OverviewTab() {
  const { data, error } = useApi<Overview>('/admin/overview');
  if (error) return <Notice kind="error">{error}</Notice>;
  if (!data) return <p className="text-muted">Indlæser …</p>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Stat
        label="Aktive elever"
        value={data.students.active}
        note={`${data.students.inactive} stoppet`}
      />
      <Stat label="Kørelærere" value={data.instructors} />
      <Stat
        label="Belægning, næste 7 dage"
        value={`${data.next7Days.occupancyPct} %`}
        note={`${data.next7Days.drivingBooked} af ${data.next7Days.drivingSlots} køretider booket`}
      />
      <Stat
        label="Færdige med køretimer"
        value={data.studentsFinishedDriving}
      />
      <Stat
        label="Gennemførte bookinger, 30 dage"
        value={data.last30Days.completed}
      />
      <Stat label="Udeblivelser, 30 dage" value={data.last30Days.noShows} />
      <Stat
        label="Aflysninger, 30 dage"
        value={
          data.last30Days.cancelledByStudent + data.last30Days.cancelledBySchool
        }
        note={`${data.last30Days.cancelledByStudent} af elever · ${data.last30Days.cancelledBySchool} af skolen`}
      />
      <Stat
        label="Evalueringer"
        value={data.evaluations.total}
        note={`${data.evaluations.last30Days} de sidste 30 dage`}
      />
    </div>
  );
}
