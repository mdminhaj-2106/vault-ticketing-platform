"use client";

import dynamic from 'next/dynamic';
import React, { useState, useSyncExternalStore } from 'react';
import { AlertCircle, ScanLine } from 'lucide-react';

// Safely lazy load camera dependencies preventing SSR build-time compile errors
const DynamicScanner = dynamic(
  () => import('@yudiel/react-qr-scanner').then((mod) => mod.Scanner),
  { ssr: false }
);

interface QRScannerProps {
  onScan: (decodedText: string) => void;
}

interface OriginInfo {
  hostname: string;
  isSecure: boolean;
  localhostUrl: string;
}

interface ScannerErrorInfo {
  name?: string;
  message?: string;
}

const subscribeToOrigin = () => () => {};
const getServerOriginInfo = () => null;
let cachedOriginKey = '';
let cachedOriginInfo: OriginInfo | null = null;

function getOriginInfo(): OriginInfo | null {
  if (typeof window === 'undefined') return null;

  const { protocol, hostname, port, pathname, search } = window.location;
  const originKey = `${protocol}|${hostname}|${port}|${pathname}|${search}`;

  if (originKey === cachedOriginKey) {
    return cachedOriginInfo;
  }

  const localhostUrl = `http://localhost:${port || '3001'}${pathname}${search}`;

  cachedOriginKey = originKey;
  cachedOriginInfo = {
    hostname,
    localhostUrl,
    isSecure: (
      protocol === 'https:' ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '[::1]' ||
      hostname === '::1'
    ),
  };

  return cachedOriginInfo;
}

function getScannerErrorInfo(error: unknown): ScannerErrorInfo {
  if (error instanceof Error) {
    return { name: error.name, message: error.message };
  }

  if (!error || typeof error !== 'object') {
    return {};
  }

  const maybeError = error as Record<string, unknown>;
  return {
    name: typeof maybeError.name === 'string' ? maybeError.name : undefined,
    message: typeof maybeError.message === 'string' ? maybeError.message : undefined,
  };
}

function ManualCredentialForm({ onScan }: QRScannerProps) {
  const [manualCode, setManualCode] = useState('');

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedCode = manualCode.trim();
    if (!trimmedCode) return;

    onScan(trimmedCode);
    setManualCode('');
  };

  return (
    <form onSubmit={handleSubmit} className="mt-4" style={{ display: 'grid', gap: '10px' }}>
      <label htmlFor="manual-ticket-code" className="text-xs font-semibold text-text-secondary">
        Manual credential entry
      </label>
      <textarea
        id="manual-ticket-code"
        value={manualCode}
        onChange={(event) => setManualCode(event.target.value)}
        placeholder="Paste ticket QR payload"
        rows={3}
        className="w-full rounded-md border border-black/10 bg-bg-primary p-3 text-sm text-text-primary"
        style={{ resize: 'vertical' }}
      />
      <button type="submit" className="btn btn-secondary w-full" disabled={!manualCode.trim()}>
        Verify Credential
      </button>
    </form>
  );
}

export default function QRScanner({ onScan }: QRScannerProps) {
  const [cameraError, setCameraError] = useState<string | null>(null);
  const originInfo = useSyncExternalStore(
    subscribeToOrigin,
    getOriginInfo,
    getServerOriginInfo
  );

  const handleScannerError = (error: unknown) => {
    console.error('Camera scanning error:', error);
    const { name, message } = getScannerErrorInfo(error);
    
    // Detect specific error types
    if (name === 'NotAllowedError' || message?.includes('Permission denied')) {
      setCameraError('Camera permission denied. Please allow camera access in browser settings.');
    } else if (name === 'NotFoundError' || message?.includes('No camera')) {
      setCameraError('No camera device found on this device.');
    } else if (name === 'NotReadableError') {
      setCameraError('Camera is already in use by another application.');
    } else if (message?.includes('secure context')) {
      setCameraError(`Camera access requires HTTPS or localhost. Currently using insecure HTTP on ${originInfo?.hostname ?? 'this host'}.`);
    } else if (message) {
      setCameraError(`Camera error: ${message}`);
    } else {
      setCameraError('Failed to access camera. Please check permissions and try again.');
    }
  };

  if (!originInfo) {
    return (
      <div 
        className="card max-w-[480px] mx-auto overflow-hidden border border-black/8 bg-bg-secondary p-4 md:p-6"
      >
        <header className="text-center mb-4">
          <h3 className="font-display font-bold text-accent">
            📷 Live Gating Scanner
          </h3>
        </header>
        <p className="text-sm text-text-secondary text-center">Preparing scanner...</p>
      </div>
    );
  }

  if (!originInfo.isSecure) {
    return (
      <div 
        className="card max-w-[480px] mx-auto overflow-hidden border border-black/8 bg-bg-secondary p-4 md:p-6"
      >
        <header className="text-center mb-4">
          <h3 className="font-display font-bold text-accent">
            📷 Live Gating Scanner
          </h3>
        </header>
        <div className="alert alert-error" role="alert">
          <AlertCircle className="alert-icon" aria-hidden="true" />
          <span>
            Camera access requires <strong>HTTPS</strong> or <strong>localhost</strong>. 
            Currently using insecure HTTP on <code>{originInfo.hostname}</code>.
            <br />
            <small style={{ marginTop: '8px', display: 'block', opacity: 0.9 }}>
              Use <a href={originInfo.localhostUrl}><code>{originInfo.localhostUrl}</code></a> instead for development.
            </small>
          </span>
        </div>
        <ManualCredentialForm onScan={onScan} />
      </div>
    );
  }

  if (cameraError) {
    return (
      <div 
        className="card max-w-[480px] mx-auto overflow-hidden border border-black/8 bg-bg-secondary p-4 md:p-6"
      >
        <header className="text-center mb-4">
          <h3 className="font-display font-bold text-accent">
            📷 Live Gating Scanner
          </h3>
        </header>
        <div className="alert alert-error" role="alert">
          <AlertCircle className="alert-icon" aria-hidden="true" />
          <span>{cameraError}</span>
        </div>
        <button
          onClick={() => setCameraError(null)}
          className="btn btn-secondary w-full mt-4"
        >
          Try Again
        </button>
        <ManualCredentialForm onScan={onScan} />
      </div>
    );
  }

  return (
    <div 
      className="card max-w-[480px] mx-auto overflow-hidden border border-black/8 bg-bg-secondary p-4 md:p-6"
    >
      <header className="text-center mb-4">
        <h3 className="font-display font-bold text-accent">
          📷 Live Gating Scanner
        </h3>
        <p className="text-xs text-text-secondary mt-0.5">
          Point the camera at the ticket QR code
        </p>
      </header>

      <div className="rounded-md overflow-hidden relative" style={{ aspectRatio: '1 / 1' }}>
        <DynamicScanner
          formats={['qr_code']}
          constraints={{
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          }}
          onScan={(detectedCodes) => {
            if (detectedCodes.length > 0) {
              const code = detectedCodes[0].rawValue;
              console.log('📷 Camera successfully scanned barcode:', code);
              onScan(code);
            }
          }}
          onError={handleScannerError}
        />
        {/* Target overlay */}
        <div 
          className="absolute inset-[15%] border-2 border-dashed border-primary/60 rounded-md pointer-events-none"
          style={{ boxShadow: '0 0 0 9999px rgba(43, 37, 32, 0.45)' }} 
        />
        {/* Scanning pulse — lets the user know the decoder is actively running */}
        <div
          style={{
            position: 'absolute',
            bottom: '10px',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: 'rgba(0,0,0,0.55)',
            backdropFilter: 'blur(4px)',
            borderRadius: '99px',
            padding: '4px 12px',
            pointerEvents: 'none',
          }}
        >
          <ScanLine size={12} style={{ color: 'hsl(142 60% 60%)' }} />
          <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#fff', letterSpacing: '0.04em' }}>Scanning…</span>
          <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'hsl(142 60% 55%)', animation: 'livePulse 1.2s ease-in-out infinite', display: 'inline-block' }} />
        </div>
      </div>
      <ManualCredentialForm onScan={onScan} />
    </div>
  );
}
