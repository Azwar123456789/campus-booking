'use client';

import { PortalShell } from '../../components/portal-shell';

const NAV = [
  { href: '/elev', label: 'Overblik', icon: '⌂' },
  { href: '/elev/tider', label: 'Mine bookinger', icon: '◷' },
  { href: '/elev/book', label: 'Book køretid', icon: '＋' },
  { href: '/elev/teori', label: 'Book teori', icon: '✎' },
  { href: '/elev/udvikling', label: 'Min udvikling', icon: '☺' },
];

export default function StudentLayout({ children }: LayoutProps<'/elev'>) {
  return (
    <PortalShell roles={['student']} portalName="Elevportal" nav={NAV}>
      {children}
    </PortalShell>
  );
}
