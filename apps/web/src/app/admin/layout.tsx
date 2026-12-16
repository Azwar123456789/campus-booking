'use client';

import { Suspense } from 'react';
import { PortalShell } from '../../components/portal-shell';

const NAV = [
  { href: '/admin', label: 'Overblik', icon: '⌂' },
  { href: '/admin/kalender', label: 'Kalender', icon: '▦' },
  { href: '/admin/teorihold', label: 'Teorihold', icon: '✎' },
  { href: '/admin/elever', label: 'Elever', icon: '☰' },
  { href: '/admin/vurdering', label: 'Vurderingsområder', icon: '☺' },
];

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return (
    // Suspense: PortalShell reads the address (usePathname). On the dynamic pages (/…/elever/[id])
    // the address is only known at request time, so Next.js (cacheComponents) needs a boundary here.
    <Suspense fallback={<p className="p-8 text-muted">Indlæser …</p>}>
      <PortalShell roles={['admin']} portalName="Administration" nav={NAV}>
        {children}
      </PortalShell>
    </Suspense>
  );
}
