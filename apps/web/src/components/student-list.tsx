'use client';

import {
  type Page,
  progressText,
  type StudentRow,
} from '@campus-booking/shared';
import Link from 'next/link';
import { useState } from 'react';
import { useApi } from '../lib/api';
import { Button, Card, Notice, input } from './ui';

const PAGE_SIZE = 20;

/**
 * Students for instructors (GET /students): all of them ("Find elev") or only the instructor's own
 * ("Mine elever"). Search by name, e-mail or phone runs in the database, one page at a time.
 */
export function StudentList({
  mine,
  profileHref,
}: {
  mine: boolean;
  profileHref: (id: string) => string;
}) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const query = new URLSearchParams({
    page: String(page),
    limit: String(PAGE_SIZE),
    ...(mine ? { mine: 'true' } : {}),
    ...(search.trim() ? { search: search.trim() } : {}),
  });
  const { data, error } = useApi<Page<StudentRow>>(
    `/students?${query.toString()}`,
  );

  return (
    <Card>
      <input
        className={`${input} mb-4 max-w-md`}
        placeholder="Søg navn, e-mail eller telefon"
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setPage(1);
        }}
        aria-label="Søg elev"
        autoFocus={!mine}
      />
      <Notice kind="error">{error}</Notice>
      {data && data.items.length === 0 && (
        <p className="text-sm text-muted">
          {mine && !search
            ? 'Du har endnu ingen elever med lektioner hos dig.'
            : 'Ingen elever fundet.'}
        </p>
      )}
      <ul className="divide-y divide-line">
        {data?.items.map((s) => (
          <li key={s.id}>
            <Link
              href={profileHref(s.id)}
              className="flex flex-wrap items-center justify-between gap-2 py-3 hover:bg-surface sm:px-2"
            >
              <span>
                <span className="font-medium">
                  {s.firstName} {s.lastName}
                </span>
                {!s.isActive && (
                  <span className="ml-2 text-xs text-muted">(stoppet)</span>
                )}
                <span className="block text-xs text-muted">
                  {s.email}
                  {s.phone && ` · ${s.phone}`}
                </span>
              </span>
              <span className="text-sm text-muted">
                Kørsel {progressText(s.drivingCompleted, s.drivingGoal)} · Teori{' '}
                {progressText(s.theoryCompleted, s.theoryGoal)} · {s.upcoming}{' '}
                kommende
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center justify-between text-sm">
        <Button
          variant="secondary"
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          Forrige
        </Button>
        <span className="text-muted">Side {page}</span>
        <Button
          variant="secondary"
          disabled={!data?.hasMore}
          onClick={() => setPage(page + 1)}
        >
          Næste
        </Button>
      </div>
    </Card>
  );
}
