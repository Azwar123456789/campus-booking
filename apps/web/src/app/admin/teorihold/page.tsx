'use client';

import { useState } from 'react';
import { LessonList } from '../../../components/lesson-list';
import { NewLesson } from '../../../components/new-lesson';
import { PageHeader } from '../../../components/portal-shell';
import { Card, Notice } from '../../../components/ui';
import { useApi } from '../../../lib/api';
import { DAY, iso } from '../../../lib/format';
import type { Instructor, LessonView, Page } from '../../../lib/types';

export default function TheoryClasses() {
  const instructors = useApi<Instructor[]>('/instructors');
  const [period] = useState(() => ({ from: iso(-7 * DAY), to: iso(42 * DAY) }));
  const query = new URLSearchParams({
    type: 'theory',
    limit: '100',
    ...period,
  });
  const classes = useApi<Page<LessonView>>(`/lessons?${query.toString()}`);
  return (
    <>
      <PageHeader
        title="Teorihold"
        intro="Opret hold med kapacitet. Fremmøde registreres pr. elev efter holdet."
      />
      <Card title="Nyt teorihold">
        <NewLesson
          type="theory"
          instructors={instructors.data ?? []}
          onCreated={classes.reload}
        />
      </Card>
      <Card title="Sidste uge og de næste seks uger">
        {classes.error && <Notice kind="error">{classes.error}</Notice>}
        {classes.data && (
          <LessonList
            lessons={classes.data.items}
            manage
            showInstructor
            onChange={classes.reload}
          />
        )}
      </Card>
    </>
  );
}
