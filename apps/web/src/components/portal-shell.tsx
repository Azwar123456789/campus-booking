'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  clearSession,
  type Role,
  type Session,
  useSession,
} from '../lib/session';
import { SuccessProvider } from './success';

/** Same logo file as campuskoreskole.dk. */
const LOGO =
  'https://campuskoreskole.dk/wp-content/uploads/2026/12/campus-koreskole-logo-480.webp';

export interface NavItem {
  href: string;
  label: string;
  icon: string;
}

const SessionContext = createContext<Session | null>(null);

/** The logged-in session inside a portal (PortalShell renders nothing until there is one). */
export function useCurrentSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error('useCurrentSession outside PortalShell');
  return session;
}

/**
 * The frame of all three portals: a sidebar on desktop, a top bar with a menu on small screens.
 * Sends anyone without the right role to the matching login.
 */
export function PortalShell({
  roles,
  portalName,
  nav,
  children,
}: {
  roles: Role[];
  portalName: string;
  nav: NavItem[];
  children: ReactNode;
}) {
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const allowed = session && roles.includes(session.user.role);

  useEffect(() => {
    if (session === null)
      router.replace(roles.includes('student') ? '/' : '/personale');
    else if (session && !roles.includes(session.user.role)) router.replace('/');
  }, [session, roles, router]);

  if (!allowed) return <p className="p-8 text-muted">Indlæser …</p>;

  const logout = () => {
    clearSession();
    router.replace(roles.includes('student') ? '/' : '/personale');
  };
  const active = (href: string) =>
    href === nav[0].href
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);
  const links = (onClick?: () => void) =>
    nav.map((item) => (
      <Link
        key={item.href}
        href={item.href}
        onClick={onClick}
        aria-current={active(item.href) ? 'page' : undefined}
        className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
          active(item.href)
            ? 'bg-cta text-navy'
            : 'text-white/85 hover:bg-white/10 hover:text-white'
        }`}
      >
        <span aria-hidden className="w-5 text-center">
          {item.icon}
        </span>
        {item.label}
      </Link>
    ));
  const user = (
    <div className="border-t border-white/15 pt-4 text-sm text-white/80">
      <p className="font-medium text-white">
        {session.user.firstName} {session.user.lastName}
      </p>
      <p className="truncate text-xs">{session.user.email}</p>
      <button
        onClick={logout}
        className="mt-3 rounded-full border border-white/30 px-4 py-1.5 text-xs hover:bg-white/10"
      >
        Log ud
      </button>
    </div>
  );

  return (
    <SessionContext.Provider value={session}>
      <div className="min-h-screen bg-surface lg:flex">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col gap-6 bg-navy p-5 lg:flex">
          <Link href={nav[0].href} className="flex items-center gap-3">
            <span className="rounded-xl bg-white p-1">
              {/* eslint-disable-next-line @next/next/no-img-element -- the website's own logo file */}
              <img
                src={LOGO}
                alt="Campus Køreskole"
                width={60}
                height={40}
                className="h-10 w-auto"
              />
            </span>
            <span className="font-display leading-tight text-white">
              Campus Køreskole
              <span className="block text-xs text-white/70">{portalName}</span>
            </span>
          </Link>
          <nav aria-label={portalName} className="flex flex-1 flex-col gap-1">
            {links()}
          </nav>
          {user}
        </aside>

        <header className="sticky top-0 z-40 flex items-center justify-between bg-navy px-4 py-3 lg:hidden">
          <Link
            href={nav[0].href}
            className="flex items-center gap-2 text-white"
          >
            <span className="rounded-lg bg-white p-0.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- the website's own logo file */}
              <img
                src={LOGO}
                alt="Campus Køreskole"
                width={48}
                height={32}
                className="h-8 w-auto"
              />
            </span>
            <span className="font-display text-sm">{portalName}</span>
          </Link>
          <button
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            className="rounded-full border border-white/30 px-4 py-1.5 text-sm text-white"
          >
            {menuOpen ? 'Luk' : 'Menu'}
          </button>
        </header>
        {menuOpen && (
          <div
            id="mobile-menu"
            className="sticky top-14 z-30 space-y-1 bg-navy px-4 pb-4 lg:hidden"
          >
            {links(() => setMenuOpen(false))}
            <div className="pt-2">{user}</div>
          </div>
        )}

        <main className="min-w-0 flex-1 px-4 py-6 lg:px-10 lg:py-8">
          <div className="mx-auto max-w-6xl space-y-6">
            <SuccessProvider>{children}</SuccessProvider>
          </div>
        </main>
      </div>
    </SessionContext.Provider>
  );
}

export function PageHeader({
  title,
  intro,
  actions,
}: {
  title: string;
  intro?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold text-navy">{title}</h1>
        {intro && <p className="mt-1 text-sm text-muted">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
