"use client";

import React, { useEffect } from 'react';
import { useDashboardStore } from '@/store/dashboard-store';
import { useArenaSocket } from '@/hooks/useArenaSocket';
import { useAuthStore, useAuthHeader } from '@/store/auth-store';
import { useRouter } from 'next/navigation';
import {
  Activity,
  DollarSign,
  Ticket,
  Users,
  UserCheck,
  Radio,
  Clock,
} from 'lucide-react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

const STAT_CARDS = [
  {
    id: 'total-revenue',
    label: 'Total Revenue',
    Icon: DollarSign,
    valueKey: 'totalSales' as const,
    format: (v: number) =>
      v.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }),
    accentColor: 'var(--color-primary)',
  },
  {
    id: 'tickets-sold',
    label: 'Tickets Purchased',
    Icon: Ticket,
    valueKey: 'ticketsSold' as const,
    format: (v: number) => v.toLocaleString(),
    accentColor: 'var(--color-accent)',
  },
  {
    id: 'capacity-remaining',
    label: 'Remaining Capacity',
    Icon: Users,
    valueKey: 'capacityRemaining' as const,
    format: (v: number) => v.toLocaleString(),
    accentColor: 'hsl(142 38% 34%)',
  },
  {
    id: 'checked-in',
    label: 'Active Check-ins',
    Icon: UserCheck,
    valueKey: 'checkedIn' as const,
    format: (v: number) => v.toLocaleString(),
    accentColor: 'hsl(25 15% 10%)',
  },
];

export default function DashboardPage() {
  useArenaSocket();
  const {
    totalSales,
    ticketsSold,
    capacityRemaining,
    checkedIn,
    liveFeed,
    tickets,
    setInitialStats,
    setInitialTickets,
  } = useDashboardStore();
  const { user } = useAuthStore();
  const authHeader = useAuthHeader();
  const router = useRouter();
  const [isHydrated, setIsHydrated] = React.useState(false);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    if (!user || user.role !== 'ADMIN') {
      router.push('/');
    }
  }, [user, router, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    if (!user || user.role !== 'ADMIN') return;

    async function loadStats() {
      try {
        const res = await fetch(`${API_URL}/tickets/dashboard/stats`, {
          headers: {
            ...authHeader,
          },
        });
        const json = await res.json();
        if (json.success && json.data) {
          setInitialStats(json.data);
        }
      } catch (err) {
        console.error('Failed to load dashboard statistics:', err);
      }
    }

    async function loadTickets() {
      try {
        const res = await fetch(`${API_URL}/tickets`, {
          headers: {
            ...authHeader,
          },
        });
        const json = await res.json();
        if (json.success && json.data) {
          setInitialTickets(json.data);
        }
      } catch (err) {
        console.error('Failed to load tickets:', err);
      }
    }

    void loadStats();
    void loadTickets();
  }, [user, authHeader, setInitialStats, setInitialTickets, isHydrated]);

  if (!isHydrated || !user || user.role !== 'ADMIN') {
    return null;
  }

  const storeValues = { totalSales, ticketsSold, capacityRemaining, checkedIn };

  return (
    <div
      className="animate-slide-up page-body"
      style={{
        maxWidth: '1200px',
        margin: '0 auto',
        padding: 'clamp(24px, 5vw, 48px) clamp(16px, 4vw, 40px)',
      }}
    >
      {/* ── Page Header ────────────────────────────────────────────── */}
      <header className="page-header">
        <h1 className="page-title">
          <Activity size={28} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
          Arena Live Tracker
        </h1>
        <p className="page-subtitle">
          Real-time statistics streaming directly from gate scanners and queue processors.
        </p>
      </header>

      {/* ── Stat Cards ───────────────────────────────────────────── */}
      <section
        aria-label="Key metrics"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '12px',
          marginBottom: '32px',
        }}
      >
        {STAT_CARDS.map(({ id, label, Icon, valueKey, format, accentColor }) => (
          <div key={id} id={id} className="stat-card">
            <div className="stat-card-label">
              <Icon size={14} style={{ color: accentColor }} aria-hidden="true" />
              {label}
            </div>
            <div className="stat-card-value" aria-live="polite">
              {format(storeValues[valueKey])}
            </div>
            <div className="stat-card-accent" style={{ background: accentColor }} />
          </div>
        ))}
      </section>

      {/* ── Live Feed ────────────────────────────────────────────── */}
      <section className="card" style={{ padding: '24px', marginBottom: '24px' }}>
        <h2 className="section-title">
          <Radio size={18} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
          <span className="live-dot" style={{ marginLeft: '2px' }} aria-hidden="true" />
          Live Feed Log
        </h2>

        {liveFeed.length === 0 ? (
          <p
            style={{
              textAlign: 'center',
              padding: '48px 0',
              fontSize: '0.875rem',
              color: 'hsl(25 6% 62%)',
              fontStyle: 'italic',
            }}
          >
            Waiting for transactions or check-in scans...
          </p>
        ) : (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              maxHeight: '360px',
              overflowY: 'auto',
              paddingRight: '4px',
            }}
            aria-live="polite"
            aria-label="Live activity feed"
          >
            {liveFeed.map((item) => (
              <div key={item.id} className="feed-row">
                <span className="feed-msg">{item.message}</span>
                <span className="feed-time">
                  <Clock size={11} aria-hidden="true" />
                  {item.timestamp}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── Tickets Registry ──────────────────────────────────────── */}
      <section className="card" style={{ padding: '24px' }}>
        <h2 className="section-title">
          <Ticket size={18} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
          Tickets Registry
        </h2>

        {tickets.length === 0 ? (
          <p
            style={{
              textAlign: 'center',
              padding: '48px 0',
              fontSize: '0.875rem',
              color: 'hsl(25 6% 62%)',
              fontStyle: 'italic',
            }}
          >
            No tickets found in registry.
          </p>
        ) : (
          <div style={{ overflowX: 'auto', marginTop: '16px' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(0,0,0,0.08)' }}>
                  <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600 }}>Reference</th>
                  <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600 }}>Attendee</th>
                  <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600 }}>Team/Group</th>
                  <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600 }}>Event & Tier</th>
                  <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600, textAlign: 'center' }}>Scans</th>
                  <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600 }}>Last Scanned</th>
                  <th style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontWeight: 600, textAlign: 'right' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => {
                  const scans = t.credentialToken?.scanCount ?? 0;
                  const lastScanned = t.credentialToken?.lastScannedAt
                    ? new Date(t.credentialToken.lastScannedAt).toLocaleString()
                    : 'Never';
                  const isScanned = scans > 0;

                  return (
                    <tr key={t.id} style={{ borderBottom: '1px solid rgba(0,0,0,0.04)', transition: 'background 120ms ease' }}>
                      <td style={{ padding: '12px 8px', fontFamily: 'monospace', fontWeight: 600, color: 'hsl(25 15% 10%)' }}>
                        {t.referenceCode}
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <div style={{ fontWeight: 500 }}>{t.user.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'hsl(25 8% 46%)' }}>{t.user.email}</div>
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        {t.group ? (
                          <span className="badge badge-primary">{t.group.name}</span>
                        ) : (
                          <span style={{ color: 'hsl(25 6% 62%)', fontStyle: 'italic', fontSize: '0.8rem' }}>None</span>
                        )}
                      </td>
                      <td style={{ padding: '12px 8px' }}>
                        <div>{t.event.name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'hsl(25 8% 46%)' }}>{t.tier.name}</div>
                      </td>
                      <td style={{ padding: '12px 8px', textAlign: 'center', fontWeight: 600 }}>
                        {scans}
                      </td>
                      <td style={{ padding: '12px 8px', color: 'hsl(25 8% 46%)', fontSize: '0.8rem' }}>
                        {lastScanned}
                      </td>
                      <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                        {isScanned ? (
                          <span className="badge badge-success">Checked In</span>
                        ) : (
                          <span className="badge badge-offline">Unscanned</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
