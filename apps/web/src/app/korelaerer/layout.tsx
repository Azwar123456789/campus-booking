'use client';

import { PortalShell } from '../../components/portal-shell';

const NAV = [
  { href: '/korelaerer', label: 'Overblik', icon: '⌂' },
  { href: '/korelaerer/kalender', label: 'Kalender', icon: '▦' },
  { href: '/korelaerer/opret', label: 'Opret køretid', icon: '＋' },
  { href: '/korelaerer/elever', label: 'Mine elever', icon: '☰' },
  { href: '/korelaerer/find-elev', label: 'Find elev', icon: '⌕' },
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
