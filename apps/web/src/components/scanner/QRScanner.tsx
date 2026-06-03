"use client";

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ScanLine, Flashlight, FlashlightOff } from 'lucide-react';

interface QRScannerProps {
  onScan: (decodedText: string) => void;
}

function ManualCredentialForm({ onScan }: QRScannerProps) {
  const [manualCode, setManualCode] = useState('');

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = manualCode.trim();
    if (!code) return;
    onScan(code);
    setManualCode('');
  };

  return (
    <form onSubmit={handleSubmit} style={{ marginTop: '16px', display: 'grid', gap: '10px' }}>
      <label htmlFor="manual-ticket-code" style={{ fontSize: '0.78rem', fontWeight: 600, color: 'hsl(25 8% 46%)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        Manual entry
      </label>
      <textarea
        id="manual-ticket-code"
        value={manualCode}
        onChange={(e) => setManualCode(e.target.value)}
        placeholder="Paste ticket QR payload or ticket ID"
        rows={3}
        className="input"
        style={{ resize: 'vertical', fontFamily: 'monospace', fontSize: '0.82rem' }}
      />
      <button type="submit" className="btn btn-secondary" disabled={!manualCode.trim()}>
        Verify Manually
      </button>
    </form>
  );
}

export default function QRScanner({ onScan }: QRScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  // Use a ref for the scanner instance — dynamic import keeps it client-only
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const scannerRef = useRef<any>(null);

  const [isClient, setIsClient] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [hasFlash, setHasFlash] = useState(false);
  const [flashOn, setFlashOn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Mount guard — qr-scanner must only run in the browser
  useEffect(() => {
    setIsClient(true);
  }, []);

  useEffect(() => {
    if (!isClient || !videoRef.current) return;

    let destroyed = false;

    async function init() {
      try {
        // Dynamic import keeps the WASM worker out of the SSR bundle
        const { default: QrScanner } = await import('qr-scanner');

        // Point the library to our public copy of the worker
        QrScanner.WORKER_PATH = '/qr-scanner-worker.min.js';

        const scanner = new QrScanner(
          videoRef.current!,
          (result: { data: string }) => {
            if (!destroyed) {
              console.log('✅ qr-scanner decoded:', result.data);
              onScan(result.data);
              // Pause for 2.5 s so the same code isn't fired repeatedly
              scanner.pause();
              setTimeout(() => {
                if (!destroyed) scanner.start().catch(() => {});
              }, 2500);
            }
          },
          {
            preferredCamera: 'environment',   // back camera
            highlightScanRegion: true,         // built-in scan box
            highlightCodeOutline: true,        // outlines detected code
            maxScansPerSecond: 15,             // battery-friendly
            onDecodeError: () => {
              // suppress per-frame "not found" noise in console
            },
          },
        );

        if (destroyed) {
          scanner.destroy();
          return;
        }

        scannerRef.current = scanner;
        await scanner.start();

        if (!destroyed) {
          setIsReady(true);
          const flash = await scanner.hasFlash();
          setHasFlash(flash);
        }
      } catch (err: unknown) {
        if (destroyed) return;
        const e = err as Error;
        if (e?.name === 'NotAllowedError' || e?.message?.includes('Permission')) {
          setError('Camera permission denied. Please allow camera access in browser settings.');
        } else if (e?.name === 'NotFoundError') {
          setError('No camera found on this device.');
        } else if (e?.name === 'NotReadableError') {
          setError('Camera is in use by another app. Close it and try again.');
        } else {
          setError(`Camera error: ${e?.message ?? 'Could not start scanner'}`);
        }
      }
    }

    void init();

    return () => {
      destroyed = true;
      if (scannerRef.current) {
        scannerRef.current.destroy();
        scannerRef.current = null;
      }
      setIsReady(false);
      setHasFlash(false);
      setFlashOn(false);
    };
  }, [isClient, onScan]);

  const toggleFlash = async () => {
    if (!scannerRef.current) return;
    await scannerRef.current.toggleFlash();
    setFlashOn((prev) => !prev);
  };

  // ── Not client yet ─────────────────────────────────────────────────────────
  if (!isClient) return null;

  // ── HTTPS guard ────────────────────────────────────────────────────────────
  const isSecure =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  if (!isSecure) {
    return (
      <div className="card" style={{ padding: '20px' }}>
        <div className="alert alert-error" role="alert">
          <AlertCircle className="alert-icon" aria-hidden="true" />
          <span>Camera requires <strong>HTTPS</strong>. Currently on insecure HTTP on <code>{window.location.hostname}</code>.</span>
        </div>
        <ManualCredentialForm onScan={onScan} />
      </div>
    );
  }

  // ── Camera error ───────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="card" style={{ padding: '20px' }}>
        <header style={{ textAlign: 'center', marginBottom: '16px' }}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'hsl(25 50% 40%)' }}>📷 Gate Scanner</h3>
        </header>
        <div className="alert alert-error" role="alert">
          <AlertCircle className="alert-icon" aria-hidden="true" />
          <span>{error}</span>
        </div>
        <button
          onClick={() => { setError(null); }}
          className="btn btn-secondary"
          style={{ width: '100%', marginTop: '12px' }}
        >
          Try Again
        </button>
        <ManualCredentialForm onScan={onScan} />
      </div>
    );
  }

  // ── Main scanner UI ────────────────────────────────────────────────────────
  return (
    <div className="card" style={{ padding: '20px' }}>
      <header style={{ textAlign: 'center', marginBottom: '16px' }}>
        <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'hsl(25 50% 40%)' }}>
          📷 Gate Scanner
        </h3>
        <p style={{ fontSize: '0.78rem', color: 'hsl(25 8% 50%)', marginTop: '4px' }}>
          {isReady ? 'Point the back camera at the ticket QR code' : 'Starting camera…'}
        </p>
      </header>

      {/* Video container — qr-scanner renders its own overlay canvas on top */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          aspectRatio: '1 / 1',
          borderRadius: '10px',
          overflow: 'hidden',
          background: '#111',
        }}
      >
        <video
          ref={videoRef}
          muted
          playsInline
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          aria-label="Camera viewfinder"
        />

        {/* Status pill */}
        <div
          style={{
            position: 'absolute',
            bottom: '10px',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            background: 'rgba(0,0,0,0.6)',
            backdropFilter: 'blur(6px)',
            borderRadius: '99px',
            padding: '5px 14px',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <ScanLine size={12} style={{ color: 'hsl(142 60% 60%)' }} />
          <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#fff', letterSpacing: '0.04em' }}>
            {isReady ? 'Scanning…' : 'Starting…'}
          </span>
          {isReady && (
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: 'hsl(142 60% 55%)',
                animation: 'livePulse 1.2s ease-in-out infinite',
                display: 'inline-block',
              }}
            />
          )}
        </div>

        {/* Flashlight button */}
        {hasFlash && (
          <button
            onClick={toggleFlash}
            style={{
              position: 'absolute',
              top: '10px',
              right: '10px',
              background: flashOn ? 'rgba(255,200,50,0.9)' : 'rgba(0,0,0,0.55)',
              backdropFilter: 'blur(4px)',
              border: 'none',
              borderRadius: '50%',
              width: '38px',
              height: '38px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            aria-label={flashOn ? 'Turn flashlight off' : 'Turn flashlight on'}
          >
            {flashOn
              ? <FlashlightOff size={16} style={{ color: '#333' }} />
              : <Flashlight size={16} style={{ color: '#fff' }} />
            }
          </button>
        )}
      </div>

      <ManualCredentialForm onScan={onScan} />
    </div>
  );
}
