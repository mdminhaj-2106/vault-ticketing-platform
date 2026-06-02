"use client";

import dynamic from 'next/dynamic';
import React from 'react';

// Safely lazy load camera dependencies preventing SSR build-time compile errors
const DynamicScanner = dynamic(
  () => import('@yudiel/react-qr-scanner').then((mod) => mod.Scanner),
  { ssr: false }
);

interface QRScannerProps {
  onScan: (decodedText: string) => void;
}

export default function QRScanner({ onScan }: QRScannerProps) {
  return (
    <div 
      className="card" 
      style={{ 
        maxWidth: '480px', 
        margin: '0 auto', 
        overflow: 'hidden', 
        border: '1px solid hsla(var(--accent), 0.3)',
        background: 'rgba(20, 22, 28, 0.6)'
      }}
    >
      <header style={{ textAlign: 'center', marginBottom: 'var(--space-4)' }}>
        <h3 style={{ fontFamily: 'var(--font-display)', color: 'hsl(var(--accent))' }}>
          📷 Live Gating Scanner
        </h3>
        <p style={{ fontSize: '0.8rem', color: 'hsl(var(--text-secondary))' }}>
          Align ticket barcode inside the viewport
        </p>
      </header>

      <div style={{ borderRadius: 'var(--radius-md)', overflow: 'hidden', position: 'relative', aspectRatio: '1' }}>
        <DynamicScanner
          onScan={(detectedCodes) => {
            if (detectedCodes.length > 0) {
              onScan(detectedCodes[0].rawValue);
            }
          }}
          onError={(error) => {
            console.error('Camera scanning failed: ', error);
          }}
        />
        {/* Sleek Overlay Target lines */}
        <div style={{
          position: 'absolute',
          inset: '15%',
          border: '2px dashed hsla(var(--accent), 0.6)',
          borderRadius: 'var(--radius-md)',
          pointerEvents: 'none',
          boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.4)'
        }} />
      </div>
    </div>
  );
}
