"use client";

import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { useBookingStore } from '@/store/booking-store';
import { useAuthStore, useAuthHeader } from '@/store/auth-store';
import { hmac } from '@noble/hashes/hmac';
import { sha256 } from '@noble/hashes/sha256';
import { utf8ToBytes, bytesToHex } from '@noble/hashes/utils';
import {
  Ticket,
  CalendarDays,
  Tag,
  Minus,
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

interface EventData {
  id: string;
  name: string;
  slug: string;
  tiers: Array<{
    id: string;
    name: string;
    price: number;
    capacity: number;
  }>;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
const RAZORPAY_WEBHOOK_SECRET =
  process.env.NEXT_PUBLIC_RAZORPAY_WEBHOOK_SECRET ||
  'simulated_checkout_signature_key';

const subscribeToHydration = () => () => {};
const getClientHydrationSnapshot = () => true;
const getServerHydrationSnapshot = () => false;

async function createRazorpaySignature(payload: string, secret: string) {
  const payloadBytes = utf8ToBytes(payload);
  const secretBytes = utf8ToBytes(secret);
  return bytesToHex(hmac(sha256, secretBytes, payloadBytes));
}

export default function CheckoutPage() {
  const { quantity, isProcessing, error, setQuantity, setProcessing, setError } = useBookingStore();
  const [successCode, setSuccessCode] = useState<string | null>(null);
  const [ticketQR, setTicketQR] = useState<{ qrImageUrl: string; isReady: boolean } | null>(null);
  const [isPolling, setIsPolling] = useState(false);

  const { user } = useAuthStore();
  const authHeader = useAuthHeader();

  const [eventData, setEventData] = useState<EventData | null>(null);
  const [selectedTierIndex] = useState<number>(0);
  const isHydrated = useSyncExternalStore(
    subscribeToHydration,
    getClientHydrationSnapshot,
    getServerHydrationSnapshot
  );

  useEffect(() => {
    async function loadSetup() {
      try {
        const res = await fetch(`${API_URL}/tickets/setup`);
        const json = await res.json();
        if (json.success && json.data) {
          setEventData(json.data);
        }
      } catch {
        setError('Failed to contact setup API. Is the backend running?');
      }
    }
    void loadSetup();
  }, [setError]);

  // Load existing booking on mount if logged in
  useEffect(() => {
    if (!user) return;

    async function loadExistingBooking() {
      try {
        const res = await fetch(`${API_URL}/tickets/user/current`, {
          headers: {
            ...authHeader,
          },
        });
        const json = await res.json();
        if (json.success && json.data && json.data.length > 0) {
          const existingTicket = json.data[0];
          setSuccessCode(existingTicket.id);
          if (existingTicket.credentialToken) {
            setTicketQR({
              qrImageUrl: existingTicket.credentialToken.qrImageUrl,
              isReady: true,
            });
          }
        }
      } catch (err) {
        console.error('Failed to load existing booking:', err);
      }
    }

    void loadExistingBooking();
  }, [user, authHeader]);

  // Poll for ticket QR code when checkout succeeds
  useEffect(() => {
    if (!successCode || !isPolling) return;

    console.log('🔄 Starting QR polling for ticket:', successCode);

    const pollInterval = setInterval(async () => {
      try {
        const res = await fetch(`${API_URL}/tickets/${successCode}`);
        const json = await res.json();
        console.log('📡 Polling response:', json);
        if (json.success && json.data) {
          console.log('✅ Ticket data received:', json.data);
          setTicketQR(json.data);
          if (json.data.isReady) {
            console.log('🎫 QR is ready!');
            setIsPolling(false);
          }
        }
      } catch (err) {
        console.error('Failed to fetch ticket QR', err);
      }
    }, 800); // Poll every 800ms

    return () => clearInterval(pollInterval);
  }, [successCode, isPolling]);

  const activeEventId = eventData?.id || '';
  const activeTier = eventData?.tiers?.[selectedTierIndex];
  const activeTierId = activeTier?.id || '';
  const activePrice = activeTier?.price || 499.00;
  const activeEventName = eventData?.name || 'Infinito Sports Fest 2026';
  const activeTierName = activeTier?.name || 'General Admission';

  const handleCheckout = async () => {
    if (!activeEventId || !activeTierId) {
      setError('Event or ticket tier details not loaded yet.');
      return;
    }

    setProcessing(true);
    setError(null);
    setSuccessCode(null);

    try {
      const response = await fetch(`${API_URL}/tickets/checkout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeader,
        },
        body: JSON.stringify({ eventId: activeEventId, tierId: activeTierId, quantity }),
      });

      const res = await response.json().catch((jsonError) => {
        console.error('Failed to parse checkout response JSON', jsonError);
        throw jsonError;
      });

      if (!response.ok) {
        setError(res.error?.message || `Checkout failed with status ${response.status}`);
        return;
      }

      if (res.success) {
        setSuccessCode(res.data.checkoutId || res.data.razorpayOrderId);
        setIsPolling(true); // Start polling for QR code

        // Simulate async Razorpay payment webhook
        const webhookBody = JSON.stringify({
          id: `evt_${Math.random().toString(36).substring(2, 12)}`,
          entity: 'event',
          account_id: 'acc_vault_123',
          event: 'payment.captured',
          payload: {
            payment: {
              entity: {
                id: `pay_${Math.random().toString(36).substring(7)}`,
                amount: activePrice * 100 * quantity,
                currency: 'INR',
                status: 'captured',
                order_id: res.data.razorpayOrderId,
              },
            },
          },
        });

        const signature = await createRazorpaySignature(webhookBody, RAZORPAY_WEBHOOK_SECRET);

        setTimeout(() => {
          void fetch(`${API_URL}/payments/razorpay-webhook`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-razorpay-signature': signature,
            },
            body: webhookBody,
          });
        }, 1200);
      } else {
        setError(res.error?.message || 'Checkout attempt failed.');
      }
    } catch (error) {
      console.error('Checkout error', error);
      setError('Service unavailable. Is the API up?');
    } finally {
      setProcessing(false);
    }
  };

  const total = (activePrice * quantity).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });

  return (
    <div
      className="animate-slide-up"
      style={{
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'clamp(20px, 5vw, 48px) clamp(16px, 4vw, 32px)',
      }}
    >
      <div
        className="card"
        style={{
          width: '100%',
          maxWidth: '480px',
          padding: 'clamp(24px, 5vw, 40px)',
        }}
      >
        {/* ── Header ────────────────────────────────────────────────── */}
        <header style={{ marginBottom: '28px', textAlign: 'center' }}>
          <span className="badge badge-primary" style={{ marginBottom: '16px' }}>
            <Ticket size={12} aria-hidden="true" />
            Vault Tickets
          </span>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.8rem, 5vw, 2.4rem)',
              fontWeight: 700,
              color: 'hsl(25 15% 10%)',
              lineHeight: 1.1,
            }}
          >
            Ticket Reservation
          </h1>
        </header>

        {/* ── Event Details ────────────────────────────────────────── */}
        <section
          style={{
            background: 'hsl(36 15% 94%)',
            border: '1px solid rgba(0,0,0,0.07)',
            borderRadius: 'var(--radius-sm)',
            padding: '16px 20px',
            marginBottom: '20px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontWeight: 600,
              fontSize: '0.95rem',
              color: 'hsl(25 15% 10%)',
              marginBottom: '8px',
            }}
          >
            <CalendarDays size={16} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            {activeEventName}
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.85rem',
              color: 'hsl(25 8% 46%)',
            }}
          >
            <Tag size={14} style={{ color: 'hsl(25 8% 46%)' }} aria-hidden="true" />
            {activeTierName}
            <span style={{ color: 'rgba(0,0,0,0.2)' }}>·</span>
            <span style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
              {activePrice.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })} / ticket
            </span>
          </div>

          {/* Quantity stepper */}
          {!successCode && (
            <div
              style={{
                marginTop: '16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '16px',
              }}
            >
              <label
                style={{
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  color: 'hsl(25 8% 46%)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                }}
              >
                Quantity
              </label>
              <div className="qty-stepper">
                <button
                  className="qty-stepper-btn"
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={quantity <= 1 || isProcessing}
                  aria-label="Decrease quantity"
                  id="qty-decrease"
                >
                  <Minus size={14} aria-hidden="true" />
                </button>
                <div className="qty-stepper-value" aria-live="polite" aria-label={`Quantity: ${quantity}`}>
                  {quantity}
                </div>
                <button
                  className="qty-stepper-btn"
                  onClick={() => setQuantity(quantity + 1)}
                  disabled={isProcessing}
                  aria-label="Increase quantity"
                  id="qty-increase"
                >
                  <Plus size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* ── Error State ──────────────────────────────────────────── */}
        {error && (
          <div className="alert alert-error" style={{ marginBottom: '16px' }} role="alert">
            <AlertCircle className="alert-icon" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* ── Success State ─────────────────────────────────────────── */}
        {successCode && (
          <div className="alert alert-success" style={{ marginBottom: '16px', flexDirection: 'column', gap: '8px' }} role="status">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 className="alert-icon" aria-hidden="true" />
              <span style={{ fontWeight: 700 }}>Booking Confirmed</span>
            </div>
            <p style={{ fontSize: '0.82rem', opacity: 0.9, lineHeight: 1.5 }}>
              Reference:{' '}
              <code
                style={{
                  fontFamily: 'monospace',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  letterSpacing: '0.03em',
                }}
              >
                {successCode}
              </code>
            </p>
            <p style={{ fontSize: '0.78rem', opacity: 0.8, lineHeight: 1.5 }}>
              {ticketQR?.isReady ? '✅ Your QR credential is ready!' : 'Reconciling payment and compiling offline QR credentials in the background.'}
            </p>
          </div>
        )}

        {/* ── QR Code Display ───────────────────────────────────────── */}
        {ticketQR?.isReady && ticketQR?.qrImageUrl && (
          <div style={{ marginBottom: '16px', padding: '16px', backgroundColor: '#f5f5f5', borderRadius: '8px', textAlign: 'center' }}>
            <p style={{ fontSize: '0.82rem', fontWeight: 600, marginBottom: '12px' }}>Your Offline QR Credential</p>
            <img
              src={ticketQR.qrImageUrl}
              alt="Ticket QR Code"
              style={{
                width: '200px',
                height: '200px',
                margin: '0 auto',
                display: 'block',
                border: '1px solid #ddd',
                borderRadius: '4px',
              }}
            />
            <p style={{ fontSize: '0.75rem', color: '#666', marginTop: '12px' }}>
              Save or screenshot this QR code for offline entry verification
            </p>
          </div>
        )}

        {/* ── Order Summary + CTA ───────────────────────────────────── */}
        {!successCode && (
          <>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '16px',
              }}
            >
              <span style={{ fontSize: '0.82rem', color: 'hsl(25 8% 46%)', fontWeight: 500 }}>Total</span>
              <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 700, color: 'hsl(25 15% 10%)' }}>
                {total}
              </span>
            </div>

            <button
              id="checkout-btn"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={handleCheckout}
              disabled={isProcessing || !eventData || !isHydrated}
            >
              {isProcessing ? (
                <>
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                  Reserving Capacity...
                </>
              ) : (
                <>
                  <Ticket size={16} aria-hidden="true" />
                  Confirm Reservation · {total}
                </>
              )}
            </button>
          </>
        )}

        {!eventData && !error && (
          <p style={{ textAlign: 'center', fontSize: '0.78rem', color: 'hsl(25 8% 46%)', marginTop: '12px' }}>
            Loading event details from API...
          </p>
        )}
      </div>
    </div>
  );
}
