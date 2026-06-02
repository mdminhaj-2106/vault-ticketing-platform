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
      className="card max-w-[480px] mx-auto overflow-hidden border border-black/8 bg-bg-secondary p-4 md:p-6"
    >
      <header className="text-center mb-4">
        <h3 className="font-display font-bold text-accent">
          📷 Live Gating Scanner
        </h3>
        <p className="text-xs text-text-secondary mt-0.5">
          Align ticket barcode inside the viewport
        </p>
      </header>

      <div className="rounded-md overflow-hidden relative aspect-square">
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
        <div 
          className="absolute inset-[15%] border-2 border-dashed border-primary/60 rounded-md pointer-events-none"
          style={{
            boxShadow: '0 0 0 9999px rgba(43, 37, 32, 0.45)'
          }} 
        />
      </div>
    </div>
  );
}

