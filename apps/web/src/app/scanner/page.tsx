"use client";

import React, { useEffect } from 'react';
import { useScannerStore } from '@/store/scanner-store';
import QRScanner from '@/components/scanner/QRScanner';

export default function ScannerPage() {
  const { isOffline, outboxCount, lastScanStatus, lastScanMessage, setNetworkState, registerScan, updateOutboxCount, syncOutbox } = useScannerStore();

  useEffect(() => {
    // 1. Initial counts
    void updateOutboxCount();

    // 2. Track connection indicators
    const handleOnline = () => {
      setNetworkState(false);
      void syncOutbox();
    };
    const handleOffline = () => {
      setNetworkState(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial state check
    setNetworkState(!navigator.onLine);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setNetworkState, updateOutboxCount, syncOutbox]);

  const handleScan = async (text: string) => {
    // Registered under dummy mock scanner profile
    await registerScan(text, 'scanner_user_99');
  };

  return (
    <main>
      <div className="glow-effect" />
      <div className="card" style={{ maxWidth: '500px', padding: 'var(--space-6)' }}>
        
        {/* Network indicator badge */}
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-6)' }}>
          <span id="connection-indicator" style={{
            fontSize: '0.8rem',
            fontWeight: 'bold',
            padding: 'var(--space-1) var(--space-3)',
            borderRadius: 'var(--radius-full)',
            background: isOffline ? 'hsla(var(--warning), 0.1)' : 'hsla(var(--success), 0.1)',
            color: isOffline ? 'hsl(var(--warning))' : 'hsl(var(--success))',
            border: isOffline ? '1px solid hsla(var(--warning), 0.2)' : '1px solid hsla(var(--success), 0.2)'
          }}>
            {isOffline ? '⚠️ OFFLINE Mode' : '🟢 ONLINE Mode'}
          </span>
          <span style={{ fontSize: '0.85rem', color: 'hsl(var(--text-secondary))' }}>
            Outbox Queue: <strong id="outbox-count">{outboxCount}</strong>
          </span>
        </header>

        {/* Dynamic Camera scanning frame */}
        <QRScanner onScan={handleScan} />

        {/* Scan outcome sheets */}
        {lastScanStatus && (
          <section 
            style={{ 
              marginTop: 'var(--space-6)',
              padding: 'var(--space-4)', 
              borderRadius: 'var(--radius-md)',
              textAlign: 'center',
              border: '1px solid',
              background: lastScanStatus === 'SUCCESS' ? 'hsla(var(--success), 0.08)' : 'hsla(var(--error), 0.08)',
              borderColor: lastScanStatus === 'SUCCESS' ? 'hsla(var(--success), 0.2)' : 'hsla(var(--error), 0.2)',
              color: lastScanStatus === 'SUCCESS' ? 'hsl(var(--success))' : 'hsl(var(--error))',
            }}
          >
            <p id="scan-status-message" style={{ fontWeight: 'bold' }}>{lastScanMessage}</p>
          </section>
        )}
      </div>
    </main>
  );
}
