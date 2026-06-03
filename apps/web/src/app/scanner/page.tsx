"use client";

import React, { useEffect } from 'react';
import { useScannerStore } from '@/store/scanner-store';
import QRScanner from '@/components/scanner/QRScanner';
import { useAuthStore } from '@/store/auth-store';
import { useRouter } from 'next/navigation';
import {
  Wifi,
  WifiOff,
  Inbox,
  ShieldCheck,
  ShieldX,
  User,
  Calendar,
  MapPin,
  Ticket,
  Users,
  RefreshCw,
  Hash,
  CheckCircle2,
  XCircle,
  Clock,
} from 'lucide-react';

function formatDate(dateStr: string) {
  try {
    return new Date(dateStr).toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function formatTime(dateStr: string | null) {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateStr;
  }
}

function getInitials(name: string) {
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

export default function ScannerPage() {
  const {
    isOffline,
    outboxCount,
    lastScanStatus,
    lastScanMessage,
    lastScanResult,
    scanProfileFailed,
    setNetworkState,
    registerScan,
    updateOutboxCount,
    syncOutbox,
    clearScanResult,
  } = useScannerStore();
  const { user } = useAuthStore();
  const router = useRouter();
  const [isHydrated, setIsHydrated] = React.useState(false);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  // Role-based redirect guard
  useEffect(() => {
    if (!isHydrated) return;
    if (!user || (user.role !== 'SCANNER' && user.role !== 'ADMIN')) {
      router.push('/');
    }
  }, [user, router, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    if (!user || (user.role !== 'SCANNER' && user.role !== 'ADMIN')) return;
    void updateOutboxCount();

    const handleOnline = () => {
      setNetworkState(false);
      void syncOutbox();
    };
    const handleOffline = () => setNetworkState(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    setNetworkState(!navigator.onLine);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setNetworkState, updateOutboxCount, syncOutbox, user, isHydrated]);

  const handleScan = async (text: string) => {
    const scannerUserId = user ? user.id : 'scanner_user_99';
    await registerScan(text, scannerUserId);
  };

  if (!isHydrated || !user || (user.role !== 'SCANNER' && user.role !== 'ADMIN')) {
    return null;
  }

  const isGranted = lastScanStatus === 'SUCCESS';
  const isDenied = lastScanStatus === 'WARNING' || lastScanStatus === 'CONFLICT' || lastScanStatus === 'ERROR';
  const showResult = lastScanStatus !== null;

  return (
    <div
      className="animate-slide-up page-body"
      style={{
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: 'clamp(20px, 5vw, 48px) clamp(16px, 4vw, 32px)',
        paddingTop: 'clamp(32px, 6vw, 56px)',
      }}
    >
      <div style={{ width: '100%', maxWidth: '480px', display: 'flex', flexDirection: 'column', gap: '16px' }}>

        {/* ── Header Card ──────────────────────────────────────── */}
        <div
          className="card"
          style={{ padding: 'clamp(16px, 4vw, 24px)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}
        >
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.3rem, 4vw, 1.6rem)',
              fontWeight: 700,
              color: 'hsl(25 15% 10%)',
              lineHeight: 1.1,
              margin: 0,
            }}
          >
            Gate Scanner
          </h1>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            {/* Connection indicator */}
            <span
              id="connection-indicator"
              className={isOffline ? 'badge badge-offline' : 'badge badge-online'}
              aria-live="polite"
            >
              {isOffline
                ? <WifiOff size={11} aria-hidden="true" />
                : <Wifi size={11} aria-hidden="true" />
              }
              {isOffline ? 'Offline' : 'Online'}
            </span>

            {/* Outbox queue count */}
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '0.8rem',
                fontWeight: 500,
                color: 'hsl(25 8% 46%)',
              }}
            >
              <Inbox size={13} aria-hidden="true" />
              <strong
                id="outbox-count"
                style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.9rem', color: 'hsl(25 15% 10%)' }}
                aria-live="polite"
                aria-label={`Outbox queue: ${outboxCount} items`}
              >
                {outboxCount}
              </strong>
              queued
            </span>
          </div>
        </div>

        {/* ── QR Camera View ────────────────────────────────────── */}
        {!showResult && (
          <QRScanner onScan={handleScan} />
        )}

        {/* ── Participant Result Card ───────────────────────────── */}
        {showResult && (
          <div
            id="scan-result"
            className="card animate-slide-up"
            style={{
              overflow: 'hidden',
              borderTop: `4px solid ${isGranted ? 'hsl(142 60% 44%)' : 'hsl(0 72% 51%)'}`,
            }}
            role="status"
            aria-live="polite"
          >
            {/* Status banner */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '16px 20px',
                background: isGranted
                  ? 'hsl(142 60% 44% / 0.08)'
                  : 'hsl(0 72% 51% / 0.08)',
                borderBottom: '1px solid hsl(25 10% 88%)',
              }}
            >
              {isGranted
                ? <ShieldCheck size={22} style={{ color: 'hsl(142 60% 40%)', flexShrink: 0 }} aria-hidden="true" />
                : <ShieldX size={22} style={{ color: 'hsl(0 72% 51%)', flexShrink: 0 }} aria-hidden="true" />
              }
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '1rem', color: isGranted ? 'hsl(142 50% 30%)' : 'hsl(0 65% 40%)' }}>
                  {isGranted ? 'Access Granted' : 'Access Denied'}
                </div>
                <div id="scan-status-message" style={{ fontSize: '0.8rem', color: 'hsl(25 8% 46%)', marginTop: '2px' }}>
                  {lastScanMessage}
                </div>
              </div>
              {isGranted
                ? <CheckCircle2 size={18} style={{ color: 'hsl(142 60% 40%)', flexShrink: 0 }} aria-hidden="true" />
                : <XCircle size={18} style={{ color: 'hsl(0 72% 51%)', flexShrink: 0 }} aria-hidden="true" />
              }
            </div>

            {/* Participant details */}
            {lastScanResult && (
              <div style={{ padding: '20px' }}>

                {/* Avatar + Name */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '20px' }}>
                  <div
                    style={{
                      width: '52px',
                      height: '52px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, hsl(25 70% 40%), hsl(25 55% 55%))',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontFamily: 'var(--font-display)',
                      fontWeight: 700,
                      fontSize: '1.2rem',
                      color: '#fff',
                      flexShrink: 0,
                      letterSpacing: '-0.5px',
                    }}
                    aria-hidden="true"
                  >
                    {getInitials(lastScanResult.attendee.name)}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'hsl(25 15% 10%)', lineHeight: 1.2 }}>
                      {lastScanResult.attendee.name}
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'hsl(25 8% 46%)', marginTop: '3px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {lastScanResult.attendee.email}
                    </div>
                  </div>
                </div>

                {/* Detail rows */}
                <div style={{ display: 'grid', gap: '10px' }}>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '8px', background: 'hsl(25 20% 96%)' }}>
                    <Hash size={14} style={{ color: 'hsl(25 40% 50%)', flexShrink: 0 }} aria-hidden="true" />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.72rem', color: 'hsl(25 8% 55%)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Reference</div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'hsl(25 15% 15%)', fontFamily: 'monospace' }}>{lastScanResult.referenceCode}</div>
                    </div>
                    <span
                      style={{
                        marginLeft: 'auto',
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '99px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        background: lastScanResult.status === 'CONFIRMED' ? 'hsl(142 60% 44% / 0.12)' : 'hsl(0 72% 51% / 0.1)',
                        color: lastScanResult.status === 'CONFIRMED' ? 'hsl(142 50% 33%)' : 'hsl(0 65% 40%)',
                      }}
                    >
                      {lastScanResult.status}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '8px', background: 'hsl(25 20% 96%)' }}>
                    <Ticket size={14} style={{ color: 'hsl(25 40% 50%)', flexShrink: 0 }} aria-hidden="true" />
                    <div>
                      <div style={{ fontSize: '0.72rem', color: 'hsl(25 8% 55%)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Event · Tier</div>
                      <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'hsl(25 15% 15%)' }}>
                        {lastScanResult.event.name}
                        <span style={{ color: 'hsl(25 8% 55%)', fontWeight: 400 }}> · </span>
                        {lastScanResult.tier.name}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '10px' }}>
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '8px', background: 'hsl(25 20% 96%)' }}>
                      <Calendar size={14} style={{ color: 'hsl(25 40% 50%)', flexShrink: 0 }} aria-hidden="true" />
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'hsl(25 8% 55%)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Date</div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'hsl(25 15% 15%)' }}>{formatDate(lastScanResult.event.date)}</div>
                      </div>
                    </div>
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '8px', background: 'hsl(25 20% 96%)' }}>
                      <MapPin size={14} style={{ color: 'hsl(25 40% 50%)', flexShrink: 0 }} aria-hidden="true" />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.72rem', color: 'hsl(25 8% 55%)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Venue</div>
                        <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'hsl(25 15% 15%)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{lastScanResult.event.venue}</div>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '10px' }}>
                    {lastScanResult.group && (
                      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '8px', background: 'hsl(25 20% 96%)' }}>
                        <Users size={14} style={{ color: 'hsl(25 40% 50%)', flexShrink: 0 }} aria-hidden="true" />
                        <div>
                          <div style={{ fontSize: '0.72rem', color: 'hsl(25 8% 55%)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Group</div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'hsl(25 15% 15%)' }}>{lastScanResult.group.name}</div>
                        </div>
                      </div>
                    )}
                    <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '8px', background: 'hsl(25 20% 96%)' }}>
                      <User size={14} style={{ color: 'hsl(25 40% 50%)', flexShrink: 0 }} aria-hidden="true" />
                      <div>
                        <div style={{ fontSize: '0.72rem', color: 'hsl(25 8% 55%)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Check-ins</div>
                        <div style={{ fontSize: '0.88rem', fontWeight: 700, color: lastScanResult.scanCount > 1 ? 'hsl(38 95% 40%)' : 'hsl(142 50% 33%)' }}>
                          #{lastScanResult.scanCount}
                          {lastScanResult.scanCount > 1 && <span style={{ fontSize: '0.72rem', marginLeft: '4px', fontWeight: 500, color: 'hsl(38 95% 40%)' }}>⚠ Re-entry</span>}
                        </div>
                      </div>
                    </div>
                    {lastScanResult.lastScannedAt && (
                      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', borderRadius: '8px', background: 'hsl(25 20% 96%)' }}>
                        <Clock size={14} style={{ color: 'hsl(25 40% 50%)', flexShrink: 0 }} aria-hidden="true" />
                        <div>
                          <div style={{ fontSize: '0.72rem', color: 'hsl(25 8% 55%)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Last scan</div>
                          <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'hsl(25 15% 15%)' }}>{formatTime(lastScanResult.lastScannedAt)}</div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Loading: scan succeeded, profile not yet fetched and not failed */}
            {isGranted && !lastScanResult && !scanProfileFailed && (
              <div style={{ padding: '20px', display: 'flex', alignItems: 'center', gap: '10px', color: 'hsl(25 8% 55%)', fontSize: '0.88rem' }}>
                <RefreshCw size={15} className="animate-spin" />
                Loading participant details…
              </div>
            )}

            {/* Fallback: profile fetch failed or timed out */}
            {isGranted && !lastScanResult && scanProfileFailed && (
              <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '0.85rem', color: 'hsl(38 80% 35%)', background: 'hsl(38 90% 95%)', borderRadius: '8px', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '1rem' }}>⚠️</span>
                  Ticket scanned & queued. Could not load participant details — check your connection.
                </div>
              </div>
            )}

            {/* Rescan button */}
            <div style={{ padding: lastScanResult ? '0 20px 20px' : '20px', paddingTop: 0 }}>
              <button
                id="rescan-btn"
                onClick={clearScanResult}
                className="btn btn-primary"
                style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
              >
                <RefreshCw size={15} aria-hidden="true" />
                Scan Next Ticket
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
