'use client';

import { useState } from 'react';
import { LessonList } from '../../components/lesson-list';
import { NewLesson } from '../../components/new-lesson';
import { Card, Notice, Shell } from '../../components/ui';
import { useApi } from '../../lib/api';
import { DAY, iso } from '../../lib/format';
import type { Session } from '../../lib/session';
import type { LessonView, Page } from '../../lib/types';

export default function InstructorPage() {
  return (
    <Shell roles={['instructor']} title="Min kalender">
      {(session) => <Calendar session={session} />}
    </Shell>
  );
}

function Calendar({ session }: { session: Session }) {
  const [period] = useState(() => ({ from: iso(-7 * DAY), to: iso(21 * DAY) }));
  const query = new URLSearchParams({
    instructorId: session.user.id,
    limit: '100',
    ...period,
  });
  const lessons = useApi<Page<LessonView>>(`/lessons?${query.toString()}`);
  return (
    <div className="space-y-6">
      <Card title="Opret ledig køretid">
        <NewLesson type="driving" onCreated={lessons.reload} />
      </Card>
      <Card title="Sidste uge og de næste tre uger">
        {lessons.error && <Notice kind="error">{lessons.error}</Notice>}
        {lessons.data && (
          <LessonList
            lessons={lessons.data.items}
            manage
            onChange={lessons.reload}
          />
        )}
        {lessons.data?.hasMore && (
          <p className="mt-3 text-xs text-muted">
            Viser de første 100 lektioner.
          </p>
        )}
      </Card>
    </div>
  );
}
