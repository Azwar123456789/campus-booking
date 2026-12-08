'use client';

import { PortalShell } from '../../components/portal-shell';

const NAV = [
  { href: '/korelaerer', label: 'Kalender', icon: '▦' },
  { href: '/korelaerer/opret', label: 'Opret ledige tider', icon: '＋' },
];

export default function InstructorLayout({
  children,
}: LayoutProps<'/korelaerer'>) {
  return (
    <PortalShell roles={['instructor']} portalName="Kørelærer" nav={NAV}>
      {children}
    </PortalShell>
  );
}
