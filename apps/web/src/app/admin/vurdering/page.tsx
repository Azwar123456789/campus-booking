'use client';

import { type FormEvent, useState } from 'react';
import { PageHeader } from '../../../components/portal-shell';
import { Button, Card, Notice, input } from '../../../components/ui';
import { api, errorText, useApi } from '../../../lib/api';
import type { Area } from '../../../lib/types';

export default function AreasPage() {
  return (
    <>
      <PageHeader
        title="Vurderingsområder"
        intro="De områder, kørelæreren giver smileys for efter hver køretime."
      />
      <AreasTab />
    </>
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
