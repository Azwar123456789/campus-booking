'use client';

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
    <PortalShell roles={['admin']} portalName="Administration" nav={NAV}>
      {children}
    </PortalShell>
  );
}
