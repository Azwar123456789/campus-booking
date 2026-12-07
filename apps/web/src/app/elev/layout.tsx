'use client';

import { PortalShell } from '../../components/portal-shell';

const NAV = [
  { href: '/elev', label: 'Overblik', icon: '⌂' },
  { href: '/elev/book', label: 'Book kørsel', icon: '＋' },
  { href: '/elev/tider', label: 'Mine tider', icon: '◷' },
  { href: '/elev/teori', label: 'Teori', icon: '✎' },
  { href: '/elev/udvikling', label: 'Min udvikling', icon: '☺' },
];

export default function StudentLayout({ children }: LayoutProps<'/elev'>) {
  return (
    <PortalShell roles={['student']} portalName="Elevportal" nav={NAV}>
      {children}
    </PortalShell>
  );
}
