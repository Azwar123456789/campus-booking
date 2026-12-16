'use client';

import { MyBookings } from '../../../components/my-bookings';
import { PageHeader } from '../../../components/portal-shell';

export default function MyTimes() {
  return (
    <>
      <PageHeader
        title="Mine bookinger"
        intro="Dine køretimer og teorihold. Afbestilling er gratis indtil 24 timer før start."
      />
      <MyBookings />
    </>
  );
}
