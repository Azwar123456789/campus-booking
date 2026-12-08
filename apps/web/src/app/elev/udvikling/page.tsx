'use client';

import { useMemo } from 'react';
import {
  EvaluationHistory,
  numberSessions,
} from '../../../components/evaluations';
import {
  PageHeader,
  useCurrentSession,
} from '../../../components/portal-shell';
import { Notice } from '../../../components/ui';
import { useApi } from '../../../lib/api';
import type { Evaluation, MyBooking } from '../../../lib/types';

export default function Development() {
  const { user } = useCurrentSession();
  const evaluations = useApi<Evaluation[]>(`/students/${user.id}/evaluations`);
  const bookings = useApi<MyBooking[]>('/bookings');
  const numbers = useMemo(
    () => numberSessions(bookings.data ?? []),
    [bookings.data],
  );
  return (
    <>
      <PageHeader
        title="Min udvikling"
        intro="Din kørelærers vurdering efter hver køretime på fem områder, og kommentarerne fra tidligere timer."
      />
      {evaluations.error && <Notice kind="error">{evaluations.error}</Notice>}
      <EvaluationHistory evaluations={evaluations.data} numbers={numbers} />
    </>
  );
}
