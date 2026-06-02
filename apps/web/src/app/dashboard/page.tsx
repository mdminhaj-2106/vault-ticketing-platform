"use client";

import React from 'react';
import { useDashboardStore } from '@/store/dashboard-store';
import { useArenaSocket } from '@/hooks/useArenaSocket';
import {
  Activity,
  DollarSign,
  Ticket,
  Users,
  UserCheck,
  Radio,
  Clock,
} from 'lucide-react';

const STAT_CARDS = [
  {
    id: 'total-revenue',
    label: 'Total Revenue',
    Icon: DollarSign,
    valueKey: 'totalSales' as const,
    format: (v: number) =>
      v.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }),
    accentColor: 'hsl(25 68% 46%)',
  },
  {
    id: 'tickets-sold',
    label: 'Tickets Purchased',
    Icon: Ticket,
    valueKey: 'ticketsSold' as const,
    format: (v: number) => v.toLocaleString(),
    accentColor: 'hsl(35 62% 40%)',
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
  const { totalSales, ticketsSold, capacityRemaining, checkedIn, liveFeed } = useDashboardStore();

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
          <Activity size={28} style={{ color: 'hsl(25 68% 46%)' }} aria-hidden="true" />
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
      <section className="card" style={{ padding: '24px' }}>
        <h2 className="section-title">
          <Radio size={18} style={{ color: 'hsl(25 68% 46%)' }} aria-hidden="true" />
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
    </div>
  );
}
