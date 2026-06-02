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
} from 'lucide-react';

export default function ScannerPage() {
  const {
    isOffline,
    outboxCount,
    lastScanStatus,
    lastScanMessage,
    setNetworkState,
    registerScan,
    updateOutboxCount,
    syncOutbox,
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
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '480px',
          padding: 'clamp(20px, 5vw, 36px)',
        }}
      >
        {/* ── Header: Status Badges ─────────────────────────────── */}
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '24px',
            flexWrap: 'wrap',
            gap: '10px',
          }}
        >
          {/* Connection indicator */}
          <span
            id="connection-indicator"
            className={isOffline ? 'badge badge-offline' : 'badge badge-online'}
            aria-live="polite"
          >
            {isOffline
              ? <WifiOff size={12} aria-hidden="true" />
              : <Wifi size={12} aria-hidden="true" />
            }
            {isOffline ? 'Offline Mode' : 'Online'}
          </span>

          {/* Outbox queue count */}
          <span
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.82rem',
              fontWeight: 500,
              color: 'hsl(25 8% 46%)',
            }}
          >
            <Inbox size={14} style={{ color: 'hsl(25 8% 46%)' }} aria-hidden="true" />
            Outbox:{' '}
            <strong
              id="outbox-count"
              style={{
                fontFamily: 'monospace',
                fontWeight: 700,
                fontSize: '0.95rem',
                color: 'hsl(25 15% 10%)',
                minWidth: '20px',
                display: 'inline-block',
                textAlign: 'center',
              }}
              aria-live="polite"
              aria-label={`Outbox queue: ${outboxCount} items`}
            >
              {outboxCount}
            </strong>
          </span>
        </header>

        {/* Page title */}
        <h1
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(1.6rem, 5vw, 2rem)',
            fontWeight: 700,
            color: 'hsl(25 15% 10%)',
            marginBottom: '20px',
            lineHeight: 1.1,
          }}
        >
          Gate Scanner
        </h1>

        {/* ── QR Camera View ────────────────────────────────────── */}
        <QRScanner onScan={handleScan} />

        {/* ── Scan Result ───────────────────────────────────────── */}
        {lastScanStatus && (
          <section
            id="scan-result"
            className={lastScanStatus === 'SUCCESS' ? 'alert alert-success' : 'alert alert-error'}
            style={{ marginTop: '20px', flexDirection: 'column', gap: '6px' }}
            role="status"
            aria-live="polite"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {lastScanStatus === 'SUCCESS'
                ? <ShieldCheck className="alert-icon" aria-hidden="true" />
                : <ShieldX className="alert-icon" aria-hidden="true" />
              }
              <span style={{ fontWeight: 700 }}>
                {lastScanStatus === 'SUCCESS' ? 'Access Granted' : 'Access Denied'}
              </span>
            </div>
            <p id="scan-status-message" style={{ fontSize: '0.82rem', opacity: 0.9, lineHeight: 1.5 }}>
              {lastScanMessage}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
