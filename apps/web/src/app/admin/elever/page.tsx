'use client';

import { progressText } from '@campus-booking/shared';
import Link from 'next/link';
import { useState } from 'react';
import { AiSummaries } from '../../../components/ai-summaries';
import { PageHeader } from '../../../components/portal-shell';
import { Button, Card, Notice, input } from '../../../components/ui';
import { useApi } from '../../../lib/api';
import type { Page } from '../../../lib/types';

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

const PAGE_SIZE = 20;

/** Search and paging run in the database: the API returns one page at a time (DB19). */
export default function Students() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<'active' | 'inactive' | 'all'>('active');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<StudentRow | null>(null);
  const query = new URLSearchParams({
    page: String(page),
    limit: String(PAGE_SIZE),
    status,
    ...(search.trim() ? { search: search.trim() } : {}),
  });
  const { data, error } = useApi<Page<StudentRow>>(
    `/admin/students?${query.toString()}`,
  );
  const shown = data?.items ?? [];
  const current = page;

  return (
    <>
      <PageHeader
        title="Elever"
        intro="Kørsel tælles i lektioner à 45 minutter; teori i gennemførte hold."
      />
      <Card>
        <div className="mb-4 flex flex-wrap gap-3">
          <input
            className={`${input} max-w-xs`}
            placeholder="Søg navn eller e-mail"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <select
            className={`${input} w-auto`}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as typeof status);
              setPage(1);
            }}
            aria-label="Status"
          >
            <option value="active">Aktive</option>
            <option value="inactive">Stoppet</option>
            <option value="all">Alle</option>
          </select>
        </div>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="text-left text-muted">
              <tr>
                <th className="py-2 pr-3 font-medium">Elev</th>
                <th className="py-2 pr-3 font-medium">Kørsel</th>
                <th className="py-2 pr-3 font-medium">Teori</th>
                <th className="py-2 pr-3 font-medium">Kommende</th>
                <th className="py-2 pr-3 font-medium">Udeblivelser</th>
                <th className="py-2 pr-3 font-medium">AI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((s) => {
                const pct = s.drivingGoal
                  ? Math.min(
                      100,
                      Math.round((100 * s.drivingCompleted) / s.drivingGoal),
                    )
                  : 0;
                return (
                  <tr key={s.id} className={s.isActive ? '' : 'text-muted'}>
                    <td className="py-2.5 pr-3">
                      <Link
                        href={`/admin/elever/${s.id}`}
                        className="font-medium text-brand underline"
                      >
                        {s.firstName} {s.lastName}
                      </Link>
                      <span className="block text-xs text-muted">
                        {s.email}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 rounded-full bg-surface">
                          <div
                            className="h-2 rounded-full bg-cta"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {progressText(s.drivingCompleted, s.drivingGoal)}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      {progressText(s.theoryCompleted, s.theoryGoal)}
                    </td>
                    <td className="py-2.5 pr-3">{s.upcoming}</td>
                    <td className="py-2.5 pr-3">{s.noShows}</td>
                    <td className="py-2.5 pr-3">
                      <Button
                        variant="secondary"
                        onClick={() => setSelected(s)}
                      >
                        Opsummering
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex items-center justify-between text-sm">
          <Button
            variant="secondary"
            disabled={current <= 1}
            onClick={() => setPage(current - 1)}
          >
            Forrige
          </Button>
          <span className="text-muted">Side {current}</span>
          <Button
            variant="secondary"
            disabled={!data?.hasMore}
            onClick={() => setPage(current + 1)}
          >
            Næste
          </Button>
        </div>
      </Card>
      {selected && (
        <AiSummaries
          key={selected.id}
          studentId={selected.id}
          name={`${selected.firstName} ${selected.lastName}`}
          onClose={() => setSelected(null)}
        />
      )}
    </>
  );
}
