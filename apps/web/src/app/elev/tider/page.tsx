'use client';

import { MyBookings } from '../../../components/my-bookings';
import { PageHeader } from '../../../components/portal-shell';

export default function MyTimes() {
  return (
    <>
      <PageHeader
        title="Mine tider"
        intro="Dine køretimer. Afbestilling er gratis indtil 24 timer før start."
      />
      <MyBookings type="driving" />
    </>
  );
}
