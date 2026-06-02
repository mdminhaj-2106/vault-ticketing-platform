"use client";

import React, { useState, useEffect } from 'react';
import { useBookingStore } from '@/store/booking-store';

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

export default function CheckoutPage() {
  const { quantity, isProcessing, error, setQuantity, setProcessing, setError } = useBookingStore();
  const [successCode, setSuccessCode] = useState<string | null>(null);

  // Real dynamic event and tier states
  const [eventData, setEventData] = useState<EventData | null>(null);
  const [selectedTierIndex] = useState<number>(0);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    const handle = requestAnimationFrame(() => {
      setIsHydrated(true);
    });
    return () => cancelAnimationFrame(handle);
  }, []);

  // Fetch real seeded event and tier details at startup
  useEffect(() => {
    async function loadSetup() {
      try {
        const res = await fetch('http://localhost:3000/tickets/setup');
        const json = await res.json();
        if (json.success && json.data) {
          setEventData(json.data);
        }
      } catch {
        setError('Failed to contact setup API. Is backend active?');
      }
    }
    void loadSetup();
  }, [setError]);

  const activeEventId = eventData?.id || '';
  const activeTier = eventData?.tiers?.[selectedTierIndex];
  const activeTierId = activeTier?.id || '';
  const activePrice = activeTier?.price || 499.00;
  const activeEventName = eventData?.name || 'Infinito Sports Fest 2026';
  const activeTierName = activeTier?.name || 'General Admission Ticket';

  const handleCheckout = async () => {
    if (!activeEventId || !activeTierId) {
      setError('Event or ticket tier details not loaded yet.');
      return;
    }

    setProcessing(true);
    setError(null);
    setSuccessCode(null);

    try {
      const response = await fetch('http://localhost:3000/tickets/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventId: activeEventId,
          tierId: activeTierId,
          quantity,
        }),
      });

      const res = await response.json();
      if (res.success) {
        setSuccessCode(res.data.checkoutId || res.data.razorpayOrderId);
        
        // Trigger simulated asynchronous Payment Webhook to emulate Razorpay callbacks
        setTimeout(() => {
          void fetch('http://localhost:3000/payments/razorpay-webhook', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-razorpay-signature': 'simulated_checkout_signature_key',
            },
            body: JSON.stringify({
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
                    order_id: res.data.gatewayOrderId,
                  },
                },
              },
            }),
          });
        }, 1200);

      } else {
        setError(res.error?.message || 'Checkout attempt failed.');
      }
    } catch {
      setError('Service unavailable. Is the API up?');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <main>
      <div className="glow-effect" />
      <div className="card" style={{ maxWidth: '520px' }}>
        <header style={{ marginBottom: 'var(--space-6)', textAlign: 'center' }}>
          <span style={{ fontSize: '0.85rem', color: 'hsl(var(--primary))', fontWeight: 'bold' }}>VAULT TICKETS</span>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '2rem' }}>Ticket Reservation</h1>
        </header>

        <section style={{ background: 'rgba(255,255,255,0.02)', padding: 'var(--space-4)', borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-6)' }}>
          <h4 style={{ color: 'hsl(var(--text-primary))' }}>🎟️ {activeEventName}</h4>
          <p style={{ fontSize: '0.9rem', color: 'hsl(var(--text-secondary))' }}>{activeTierName} • ${activePrice.toFixed(2)} USD</p>
          
          <div style={{ marginTop: 'var(--space-4)', display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
            <label style={{ fontSize: '0.9rem' }}>Quantity:</label>
            <input 
              type="number" 
              min="1" 
              value={quantity} 
              onChange={(e) => setQuantity(parseInt(e.target.value) || 1)} 
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--glass-border)',
                color: '#fff',
                padding: 'var(--space-2)',
                borderRadius: 'var(--radius-sm)',
                width: '70px',
                textAlign: 'center'
              }}
            />
          </div>
        </section>

        {error && (
          <div style={{ background: 'hsla(var(--error), 0.1)', border: '1px solid hsla(var(--error), 0.3)', color: 'hsl(var(--error))', padding: 'var(--space-3)', borderRadius: 'var(--radius-sm)', marginBottom: 'var(--space-4)', fontSize: '0.9rem' }}>
            {error}
          </div>
        )}

        {successCode && (
          <div style={{ background: 'hsla(var(--success), 0.1)', border: '1px solid hsla(var(--success), 0.3)', color: 'hsl(var(--success))', padding: 'var(--space-4)', borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-4)', textAlign: 'center' }}>
            <h3>🎉 Booking Initiated!</h3>
            <p style={{ fontSize: '0.9rem', marginTop: 'var(--space-1)' }}>Your Booking Reference: <strong>{successCode}</strong></p>
            <p style={{ fontSize: '0.8rem', opacity: 0.8, marginTop: 'var(--space-2)' }}>Reconciling payment and compiling secure offline QR keys in background...</p>
          </div>
        )}

        <button 
          className="btn btn-primary" 
          onClick={handleCheckout} 
          disabled={isProcessing || !eventData || !isHydrated} 
          style={{ width: '100%' }}
        >
          {isProcessing ? '⚡ Reserving Capacity...' : `Book Tickets • $${(activePrice * quantity).toLocaleString()}`}
        </button>
      </div>
    </main>
  );
}
