'use client';

import { type FormEvent, useState } from 'react';
import { LessonList } from '../../components/lesson-list';
import { NewLesson } from '../../components/new-lesson';
import { Button, Card, Notice, Shell, input } from '../../components/ui';
import { api, errorText, useApi } from '../../lib/api';
import { DAY, iso } from '../../lib/format';
import type { Area, Instructor, LessonView, Page } from '../../lib/types';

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
interface StudentRow {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  isActive: boolean;
  drivingCompleted: number;
  drivingGoal: number;
  theoryCompleted: number;
  theoryGoal: number;
  upcoming: number;
  noShows: number;
}

export default function AdminPage() {
  return (
    <Shell roles={['admin']} title="Administration">
      {() => <Admin />}
    </Shell>
  );
}

function Admin() {
  const [tab, setTab] = useState<
    'overblik' | 'kalender' | 'elever' | 'evaluering'
  >('overblik');
  const tabs = [
    ['overblik', 'Overblik'],
    ['kalender', 'Kalender og teorihold'],
    ['elever', 'Elever'],
    ['evaluering', 'Vurderingsområder'],
  ] as const;
  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2" aria-label="Administration">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            aria-current={tab === key ? 'page' : undefined}
            className={`rounded-full px-4 py-1.5 text-sm ${tab === key ? 'bg-brand text-white' : 'border border-line bg-white'}`}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === 'overblik' && <OverviewTab />}
      {tab === 'kalender' && <CalendarTab />}
      {tab === 'elever' && <StudentsTab />}
      {tab === 'evaluering' && <AreasTab />}
    </div>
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
        label="Gennemførte lektioner, 30 dage"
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

function CalendarTab() {
  const instructors = useApi<Instructor[]>('/instructors');
  const [instructorId, setInstructorId] = useState('');
  const [period] = useState(() => ({ from: iso(-1 * DAY), to: iso(7 * DAY) }));
  const query = new URLSearchParams({
    limit: '100',
    ...period,
    ...(instructorId ? { instructorId } : {}),
  });
  const lessons = useApi<Page<LessonView>>(`/lessons?${query.toString()}`);
  return (
    <div className="space-y-6">
      <Card title="Opret teorihold">
        <NewLesson
          type="theory"
          instructors={instructors.data ?? []}
          onCreated={lessons.reload}
        />
      </Card>
      <Card
        title="Alle kalendere, næste 7 dage"
        action={
          <select
            className={`${input} w-auto`}
            value={instructorId}
            onChange={(e) => setInstructorId(e.target.value)}
          >
            <option value="">Alle kørelærere</option>
            {(instructors.data ?? []).map((i) => (
              <option key={i.id} value={i.id}>
                {i.firstName} {i.lastName}
              </option>
            ))}
          </select>
        }
      >
        {lessons.error && <Notice kind="error">{lessons.error}</Notice>}
        {lessons.data && (
          <LessonList
            lessons={lessons.data.items}
            manage
            showInstructor
            onChange={lessons.reload}
          />
        )}
        {lessons.data?.hasMore && (
          <p className="mt-3 text-xs text-muted">
            Viser de første 100. Vælg en kørelærer for at se flere.
          </p>
        )}
      </Card>
    </div>
  );
}

function StudentsTab() {
  const { data, error } = useApi<StudentRow[]>('/admin/students');
  const [search, setSearch] = useState('');
  const shown = (data ?? []).filter((s) =>
    `${s.firstName} ${s.lastName} ${s.email}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <Card
      title={`Elever (${data?.length ?? '…'})`}
      action={
        <input
          className={`${input} w-56`}
          placeholder="Søg navn eller e-mail"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      }
    >
      {error && <Notice kind="error">{error}</Notice>}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-muted">
            <tr>
              <th className="py-2 pr-3 font-medium">Navn</th>
              <th className="py-2 pr-3 font-medium">Køretimer</th>
              <th className="py-2 pr-3 font-medium">Teori</th>
              <th className="py-2 pr-3 font-medium">Kommende</th>
              <th className="py-2 pr-3 font-medium">Udeblivelser</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.map((s) => (
              <tr key={s.id} className={s.isActive ? '' : 'text-muted'}>
                <td className="py-2 pr-3">
                  {s.firstName} {s.lastName}
                  <span className="block text-xs text-muted">
                    {s.email}
                    {s.isActive ? '' : ' · stoppet'}
                  </span>
                </td>
                <td className="py-2 pr-3">
                  {s.drivingCompleted}/{s.drivingGoal}
                </td>
                <td className="py-2 pr-3">
                  {s.theoryCompleted}/{s.theoryGoal}
                </td>
                <td className="py-2 pr-3">{s.upcoming}</td>
                <td className="py-2 pr-3">{s.noShows}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function AreasTab() {
  const areas = useApi<Area[]>('/evaluation-areas?includeInactive=true');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function add(e: FormEvent) {
    e.preventDefault();
    try {
      await api('/evaluation-areas', { method: 'POST', body: { code, name } });
      setCode('');
      setName('');
      setError(null);
      areas.reload();
    } catch (err) {
      setError(errorText(err));
    }
  }
  async function toggle(a: Area) {
    try {
      await api(`/evaluation-areas/${a.id}`, {
        method: 'PATCH',
        body: { isActive: !a.isActive },
      });
      areas.reload();
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <Card title="Vurderingsområder">
      <p className="mb-4 text-sm text-muted">
        Kørelæreren giver én smiley pr. aktivt område efter hver køretime. Et
        områdes navn kan ikke ændres, når det er oprettet, så gamle evalueringer
        bevarer deres betydning. Opret i stedet et nyt område og deaktivér det
        gamle.
      </p>
      <Notice kind="error">{error}</Notice>
      <ul className="my-4 divide-y divide-line">
        {(areas.data ?? []).map((a) => (
          <li
            key={a.id}
            className="flex items-center justify-between gap-2 py-2 text-sm"
          >
            <span className={a.isActive ? '' : 'text-muted line-through'}>
              {a.name} <span className="text-xs text-muted">({a.code})</span>
            </span>
            <Button variant="secondary" onClick={() => void toggle(a)}>
              {a.isActive ? 'Deaktivér' : 'Aktivér'}
            </Button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="grid gap-3 sm:grid-cols-3">
        <input
          className={input}
          required
          placeholder="Navn, fx Parkering"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <input
          className={input}
          required
          pattern="[a-z][a-z0-9_]*"
          placeholder="kode, fx parking"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <Button>Tilføj område</Button>
      </form>
    </Card>
  );
}
