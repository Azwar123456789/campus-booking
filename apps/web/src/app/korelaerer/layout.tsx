'use client';

import { Suspense } from 'react';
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
    // Suspense: PortalShell reads the address (usePathname). On the dynamic pages (/…/elever/[id])
    // the address is only known at request time, so Next.js (cacheComponents) needs a boundary here.
    <Suspense fallback={<p className="p-8 text-muted">Indlæser …</p>}>
      <PortalShell roles={['instructor']} portalName="Kørelærer" nav={NAV}>
        {children}
      </PortalShell>
    </Suspense>
  );
}
