"use client";

import React, { useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Ticket,
  Activity,
  ScanLine,
  CalendarDays,
  LogIn,
  LogOut,
  UserPlus,
  ChevronsLeft,
  ChevronsRight,
  User,
  GraduationCap,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth-store';

const NAV_ITEMS = [
  { href: '/',          label: 'Home',          Icon: LayoutDashboard },
  { href: '/academy',   label: 'Academy',       Icon: GraduationCap   },
  { href: '/events',    label: 'Events',        Icon: CalendarDays    },
  { href: '/checkout',  label: 'Buy Tickets',   Icon: Ticket          },
  { href: '/dashboard', label: 'Dashboard',     Icon: Activity        },
  { href: '/scanner',   label: 'Gate Scanner',  Icon: ScanLine        },
];

const SIDEBAR_COLLAPSE_QUERY = '(max-width: 1279px)';

function subscribeToSidebarQuery(callback: () => void) {
  if (typeof window === 'undefined') {
    return () => {};
  }

  const mediaQuery = window.matchMedia(SIDEBAR_COLLAPSE_QUERY);
  mediaQuery.addEventListener('change', callback);
  return () => mediaQuery.removeEventListener('change', callback);
}

function getSidebarQuerySnapshot() {
  return typeof window !== 'undefined' && window.matchMedia(SIDEBAR_COLLAPSE_QUERY).matches;
}

function getServerSidebarQuerySnapshot() {
  return false;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router   = useRouter();
  const { user, logout } = useAuthStore();

  const visibleNavItems = NAV_ITEMS.filter(({ href }) => {
    if (href === '/dashboard') {
      return user?.role === 'ADMIN';
    }
    if (href === '/scanner') {
      return user?.role === 'ADMIN' || user?.role === 'SCANNER';
    }
    return true;
  });

  const isNarrowViewport = useSyncExternalStore(
    subscribeToSidebarQuery,
    getSidebarQuerySnapshot,
    getServerSidebarQuerySnapshot
  );
  const [isManuallyCollapsed, setManuallyCollapsed] = useState(false);
  const collapsed = isNarrowViewport || isManuallyCollapsed;

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname.startsWith(href);

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  return (
    <div className="app-shell">

      {/* ── Sidebar (tablet+) ───────────────────────────────────────────── */}
      <aside className={`sidebar${collapsed ? ' collapsed' : ''}`} aria-label="Main navigation">

        {/* Brand */}
        <div className="sidebar-brand">
          <span className="sidebar-wordmark" aria-label="Vault">VAULT</span>
          <button
            className="sidebar-collapse-btn"
            onClick={() => setManuallyCollapsed(!isManuallyCollapsed)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand' : 'Collapse'}
          >
            {collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
          </button>
        </div>

        {/* Nav links */}
        <nav className="sidebar-nav">
          {visibleNavItems.map(({ href, label, Icon }) => (
            <Link
              key={href}
              href={href}
              className={`nav-link${isActive(href) ? ' active' : ''}`}
              title={collapsed ? label : undefined}
              aria-current={isActive(href) ? 'page' : undefined}
            >
              <Icon className="nav-link-icon" aria-hidden="true" />
              <span className="nav-link-label">{label}</span>
            </Link>
          ))}
        </nav>

        {/* Auth section */}
        <div style={{ padding: '12px', borderTop: '1px solid rgba(0,0,0,0.06)', display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {user ? (
            <>
              <div
                className="nav-link"
                style={{ pointerEvents: 'none', cursor: 'default', marginBottom: '2px' }}
                title={user.name}
              >
                <User className="nav-link-icon" aria-hidden="true" style={{ color: 'var(--color-primary)' }} />
                <span className="nav-link-label" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                  {user.name.split(' ')[0]}
                </span>
              </div>
              <button
                className="nav-link"
                onClick={handleLogout}
                style={{ width: '100%', border: 'none', background: 'none', textAlign: 'left' }}
                title="Sign out"
              >
                <LogOut className="nav-link-icon" aria-hidden="true" />
                <span className="nav-link-label">Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <Link href="/auth/login" className={`nav-link${isActive('/auth/login') ? ' active' : ''}`} title={collapsed ? 'Sign In' : undefined}>
                <LogIn className="nav-link-icon" aria-hidden="true" />
                <span className="nav-link-label">Sign In</span>
              </Link>
              <Link href="/auth/register" className={`nav-link${isActive('/auth/register') ? ' active' : ''}`} title={collapsed ? 'Register' : undefined}>
                <UserPlus className="nav-link-icon" aria-hidden="true" />
                <span className="nav-link-label">Register</span>
              </Link>
            </>
          )}
        </div>

        {/* Version footer */}
        <div className="sidebar-footer">
          <span className="sidebar-version">v0.1 · Academy Phase 1</span>
        </div>
      </aside>

      {/* ── Main Content ───────────────────────────────────────────────── */}
      <main
        id="main-content"
        className={`main-content${collapsed ? ' sidebar-collapsed' : ''}`}
      >
        {children}
      </main>

      {/* ── Bottom Navigation (mobile) ─────────────────────────────────── */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {visibleNavItems.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            className={`bottom-nav-item${isActive(href) ? ' active' : ''}`}
            aria-current={isActive(href) ? 'page' : undefined}
          >
            <Icon className="bottom-nav-icon" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        ))}
        {/* Auth tab on mobile */}
        {user ? (
          <button
            className="bottom-nav-item"
            onClick={handleLogout}
            style={{ border: 'none', background: 'none', cursor: 'pointer' }}
          >
            <LogOut className="bottom-nav-icon" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        ) : (
          <Link href="/auth/login" className={`bottom-nav-item${isActive('/auth/login') ? ' active' : ''}`}>
            <LogIn className="bottom-nav-icon" aria-hidden="true" />
            <span>Sign In</span>
          </Link>
        )}
      </nav>
    </div>
  );
}
