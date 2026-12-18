'use client';

import type { Page, StudentRow } from '@campus-booking/shared';
import { useState } from 'react';
import { useApi } from '../lib/api';
import { input } from './ui';

export type PickedStudent = Pick<
  StudentRow,
  'id' | 'firstName' | 'lastName' | 'email'
>;

/**
 * Optional student search for instructors: name, e-mail or phone, searched in the database
 * (GET /students, paginated). Shows at most 8 matches; nothing is loaded before two characters.
 */
export function StudentPicker({
  value,
  onChange,
}: {
  value: PickedStudent | null;
  onChange: (student: PickedStudent | null) => void;
}) {
  const [search, setSearch] = useState('');
  const term = search.trim();
  const results = useApi<Page<StudentRow>>(
    term.length >= 2
      ? `/students?${new URLSearchParams({ search: term, limit: '8' }).toString()}`
      : null,
  );

  if (value)
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-line bg-brand-light px-3 py-2 text-sm">
        <span>
          <span className="font-medium">
            {value.firstName} {value.lastName}
          </span>
          <span className="block text-xs text-muted">{value.email}</span>
        </span>
        <button
          type="button"
          className="rounded-full px-2 text-muted hover:bg-white"
          onClick={() => onChange(null)}
          aria-label="Fjern elev"
        >
          ×
        </button>
      </div>
    );

  return (
    <div className="relative">
      <input
        className={input}
        placeholder="Søg navn, e-mail eller telefon (valgfrit)"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        aria-label="Søg elev"
      />
      {term.length >= 2 && (
        <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-lg border border-line bg-white text-sm shadow-lg">
          {results.error && (
            <li className="p-2 text-red-700">{results.error}</li>
          )}
          {!results.data && !results.error && (
            <li className="p-2 text-muted">Søger …</li>
          )}
          {results.data?.items.length === 0 && (
            <li className="p-2 text-muted">Ingen elever fundet.</li>
          )}
          {results.data?.items.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left hover:bg-brand-light"
                onClick={() => {
                  onChange(s);
                  setSearch('');
                }}
              >
                <span className="font-medium">
                  {s.firstName} {s.lastName}
                </span>
                <span className="block text-xs text-muted">
                  {s.email}
                  {s.phone && ` · ${s.phone}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
