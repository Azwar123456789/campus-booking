'use client';

import type { AiSummary } from '@campus-booking/shared';
import { useState } from 'react';
import { api, errorText, useApi } from '../lib/api';
import { dateTime } from '../lib/format';
import { useSuccess } from './success';
import { Button, Card, Notice } from './ui';

/**
 * AI summaries of one student's progress (ADR-030). The API reads the student's lessons, asks the AI
 * and stores the answer; here we only show the stored summaries and ask for a new one. The AI can be
 * switched off on a server (AI_PROVIDER=disabled): the API then answers AI_DISABLED and we show why.
 */
export function AiSummaries({
  studentId,
  name,
  onClose,
}: {
  studentId: string;
  name: string;
  onClose: () => void;
}) {
  const { data, error, reload } = useApi<AiSummary[]>(
    `/students/${studentId}/ai-summaries`,
  );
  const [busy, setBusy] = useState(false);
  const success = useSuccess();
  const [generateError, setGenerateError] = useState<string | null>(null);

  async function generate() {
    setBusy(true);
    setGenerateError(null);
    try {
      await api(`/students/${studentId}/ai-summaries`, { method: 'POST' });
      reload();
      success({ title: 'Opsummeringen er lavet', text: name });
    } catch (e) {
      setGenerateError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card
      title={`AI-opsummering: ${name}`}
      action={
        <div className="flex gap-2">
          <Button onClick={generate} disabled={busy}>
            {busy ? 'Genererer …' : 'Lav ny opsummering'}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Luk
          </Button>
        </div>
      }
    >
      <p className="mb-3 text-sm text-muted">
        Laves ud fra elevens gennemførte lektioner og kørelærerens noter.
        Teksten er et forslag fra en AI-model og skal læses kritisk.
      </p>
      <Notice kind="error">{generateError ?? error}</Notice>
      {data && data.length === 0 && (
        <p className="text-sm text-muted">Ingen opsummeringer endnu.</p>
      )}
      <ul className="space-y-3">
        {data?.map((s) => (
          <li key={s.id} className="rounded-lg border border-line p-3">
            <p className="whitespace-pre-line text-sm">{s.summary}</p>
            <p className="mt-2 text-xs text-muted">
              {dateTime(s.createdAt)} · {s.provider} ({s.model}) ·{' '}
              {s.sourceLessonCount} lektioner
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
