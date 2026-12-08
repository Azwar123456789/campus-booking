'use client';

import { NewLesson } from '../../../components/new-lesson';
import { PageHeader } from '../../../components/portal-shell';
import { Card } from '../../../components/ui';

export default function CreateSlots() {
  return (
    <>
      <PageHeader
        title="Opret ledige tider"
        intro="Du bestemmer selv, hvilke dage og tider eleverne kan booke. En almindelig køretime er 90 minutter."
      />
      <Card>
        <NewLesson type="driving" onCreated={() => undefined} />
      </Card>
    </>
  );
}
