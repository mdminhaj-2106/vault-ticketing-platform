"use client";

import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ScanLine, Flashlight, FlashlightOff } from 'lucide-react';

interface QRScannerProps {
  onScan: (decodedText: string) => void;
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
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const lastScanRef = useRef<number>(0);
  const torchRef = useRef<MediaStreamTrack | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setIsClient(true);
  }, []);

  // ── Camera init ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isClient) return;

    let cancelled = false;

    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        // Apply continuous autofocus if available
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          torchRef.current = videoTrack;
          try {
            const capabilities = videoTrack.getCapabilities() as MediaTrackCapabilities & {
              focusMode?: string[];
              torch?: boolean;
            };
            const constraints: MediaTrackConstraints & { advanced?: object[] } = {};

            if (capabilities.focusMode?.includes('continuous')) {
              constraints.advanced = [{ focusMode: 'continuous' } as object];
            }

            if (Object.keys(constraints).length > 0) {
              await videoTrack.applyConstraints(constraints);
            }

            if (capabilities.torch) {
              setTorchSupported(true);
            }
          } catch {
            // Autofocus constraints not supported — continue silently
          }
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.setAttribute('playsinline', 'true');
          await videoRef.current.play();
          setIsReady(true);
          startDecodeLoop();
        }
      } catch (err: unknown) {
        if (cancelled) return;
        const e = err as Error;
        if (e.name === 'NotAllowedError') {
          setError('Camera permission denied. Please allow camera access in browser settings.');
        } else if (e.name === 'NotFoundError') {
          setError('No camera found on this device.');
        } else if (e.name === 'NotReadableError') {
          setError('Camera is in use by another app. Close it and try again.');
        } else {
          setError(`Camera error: ${e.message ?? 'Unknown error'}`);
        }
      }
    }

    function startDecodeLoop() {
      // Dynamically import jsQR so it never runs on the server
      import('jsqr').then(({ default: jsQR }) => {
        function tick() {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (!video || !canvas || video.readyState < 2) {
            rafRef.current = requestAnimationFrame(tick);
            return;
          }

          const now = Date.now();
          // Decode at ~30 fps — fast enough for snappy scanning
          if (now - lastScanRef.current < 33) {
            rafRef.current = requestAnimationFrame(tick);
            return;
          }
          lastScanRef.current = now;

          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) {
            rafRef.current = requestAnimationFrame(tick);
            return;
          }

          // Scale down to max 400px — jsQR decodes reliably at this size
          // but processes 20x fewer pixels than 1920x1080 → much faster on mobile
          const MAX = 400;
          const scale = Math.min(1, MAX / Math.max(video.videoWidth, video.videoHeight));
          canvas.width = Math.floor(video.videoWidth * scale);
          canvas.height = Math.floor(video.videoHeight * scale);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const result = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: 'dontInvert',
          });

          if (result) {
            console.log('📷 jsQR decoded:', result.data);
            onScan(result.data);
            // Throttle so a single QR doesn’t fire repeatedly
            lastScanRef.current = now + 2500;
          }

          rafRef.current = requestAnimationFrame(tick);
        }

        rafRef.current = requestAnimationFrame(tick);
      }).catch((err) => {
        console.error('Failed to load jsQR:', err);
        setError('QR decoder failed to load. Please try the manual entry below.');
      });
    }

    void startCamera();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [isClient, onScan]);

  // ── Torch toggle ────────────────────────────────────────────────────────────
  async function toggleTorch() {
    if (!torchRef.current) return;
    const next = !torchOn;
    try {
      await torchRef.current.applyConstraints({
        advanced: [{ torch: next } as object],
      });
      setTorchOn(next);
    } catch {
      // Torch not supported on this device
    }
  }

  // ── Render ──────────────────────────────────────────────────────────────────
  if (!isClient) return null;

  const isSecure =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  if (!isSecure) {
    return (
      <div className="card" style={{ padding: '20px' }}>
        <div className="alert alert-error" role="alert">
          <AlertCircle className="alert-icon" aria-hidden="true" />
          <span>
            Camera requires <strong>HTTPS</strong>. Currently on insecure HTTP on{' '}
            <code>{window.location.hostname}</code>.
          </span>
        </div>
        <ManualCredentialForm onScan={onScan} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="card" style={{ padding: '20px' }}>
        <header style={{ textAlign: 'center', marginBottom: '16px' }}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'hsl(25 50% 40%)' }}>
            📷 Live Gating Scanner
          </h3>
        </header>
        <div className="alert alert-error" role="alert">
          <AlertCircle className="alert-icon" aria-hidden="true" />
          <span>{error}</span>
        </div>
        <button onClick={() => { setError(null); setIsReady(false); }} className="btn btn-secondary" style={{ width: '100%', marginTop: '12px' }}>
          Try Again
        </button>
        <ManualCredentialForm onScan={onScan} />
      </div>
    );
  }

  return (
    <div className="card" style={{ padding: '20px' }}>
      <header style={{ textAlign: 'center', marginBottom: '16px' }}>
        <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, color: 'hsl(25 50% 40%)' }}>
          📷 Live Gating Scanner
        </h3>
        <p style={{ fontSize: '0.78rem', color: 'hsl(25 8% 50%)', marginTop: '4px' }}>
          Point the back camera at the ticket QR code
        </p>
      </header>

      {/* Video container */}
      <div style={{ position: 'relative', width: '100%', aspectRatio: '1 / 1', borderRadius: '10px', overflow: 'hidden', background: '#111' }}>
        {/* Live video feed */}
        <video
          ref={videoRef}
          muted
          playsInline
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
          aria-label="Camera viewfinder"
        />

        {/* Hidden canvas for pixel capture (zero size, off-screen) */}
        <canvas ref={canvasRef} style={{ display: 'none' }} />

        {/* Dark vignette + target box overlay */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
          }}
        >
          {/* Semi-transparent border regions */}
          <div style={{ position: 'absolute', inset: 0, boxShadow: 'inset 0 0 0 9999px rgba(0,0,0,0.45)' }} />
          {/* Clear target window */}
          <div
            style={{
              position: 'absolute',
              top: '15%', left: '15%', right: '15%', bottom: '15%',
              borderRadius: '12px',
              boxShadow: '0 0 0 9999px rgba(0,0,0,0.45)',
              border: '2px solid rgba(255,255,255,0.7)',
            }}
          >
            {/* Corner accents */}
            {[
              { top: -2, left: -2, borderTop: '3px solid hsl(25 70% 55%)', borderLeft: '3px solid hsl(25 70% 55%)', borderRadius: '10px 0 0 0' },
              { top: -2, right: -2, borderTop: '3px solid hsl(25 70% 55%)', borderRight: '3px solid hsl(25 70% 55%)', borderRadius: '0 10px 0 0' },
              { bottom: -2, left: -2, borderBottom: '3px solid hsl(25 70% 55%)', borderLeft: '3px solid hsl(25 70% 55%)', borderRadius: '0 0 0 10px' },
              { bottom: -2, right: -2, borderBottom: '3px solid hsl(25 70% 55%)', borderRight: '3px solid hsl(25 70% 55%)', borderRadius: '0 0 10px 0' },
            ].map((style, i) => (
              <div key={i} style={{ position: 'absolute', width: '20px', height: '20px', ...style }} />
            ))}
          </div>
        </div>

        {/* Bottom status bar */}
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
          }}
        >
          <ScanLine size={12} style={{ color: 'hsl(142 60% 60%)' }} />
          <span style={{ fontSize: '0.72rem', fontWeight: 600, color: '#fff', letterSpacing: '0.04em' }}>
            {isReady ? 'Scanning…' : 'Starting camera…'}
          </span>
          {isReady && (
            <span
              style={{
                width: '6px', height: '6px', borderRadius: '50%',
                background: 'hsl(142 60% 55%)',
                animation: 'livePulse 1.2s ease-in-out infinite',
                display: 'inline-block',
              }}
            />
          )}
        </div>

        {/* Torch button — only shown if hardware supports it */}
        {torchSupported && (
          <button
            onClick={toggleTorch}
            style={{
              position: 'absolute',
              top: '10px',
              right: '10px',
              background: torchOn ? 'rgba(255,200,50,0.85)' : 'rgba(0,0,0,0.5)',
              backdropFilter: 'blur(4px)',
              border: 'none',
              borderRadius: '50%',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            aria-label={torchOn ? 'Turn flashlight off' : 'Turn flashlight on'}
          >
            {torchOn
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
