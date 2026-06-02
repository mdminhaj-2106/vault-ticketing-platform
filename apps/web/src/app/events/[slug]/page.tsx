"use client";

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Calendar, MapPin, Tag, Ticket, Users, ChevronLeft, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useAuthStore } from '@/store/auth-store';

interface TicketTier {
  id: string;
  name: string;
  price: number;
  capacity: number;
  soldCount?: number;
}

interface VaultEvent {
  id: string;
  name: string;
  slug: string;
  date: string;
  venue: string;
  category: string;
  isOpen: boolean;
  tiers: TicketTier[];
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

export default function EventDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuthStore();

  const [event, setEvent]         = useState<VaultEvent | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError]         = useState<string | null>(null);
  const [selectedTier, setSelectedTier] = useState<TicketTier | null>(null);

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      try {
        const res = await fetch(`${API_URL}/events/${params.slug}`);
        const json = await res.json();
        if (json.success) {
          setEvent(json.data);
          if (json.data.tiers?.length) setSelectedTier(json.data.tiers[0]);
        } else {
          setError(json.error?.message || 'Event not found.');
        }
      } catch {
        setError('Cannot reach events API.');
      } finally {
        setIsLoading(false);
      }
    }
    void load();
  }, [params.slug]);

  if (isLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '80px 0' }}>
        <Loader2 size={32} className="animate-spin" style={{ color: 'var(--color-primary)' }} />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div style={{ maxWidth: '600px', margin: '48px auto', padding: '0 24px' }}>
        <div className="alert alert-error" role="alert">
          <AlertCircle className="alert-icon" />
          <span>{error ?? 'Event not found.'}</span>
        </div>
        <Link href="/events" className="btn btn-outline" style={{ marginTop: '16px', display: 'inline-flex' }}>
          <ChevronLeft size={16} /> Back to Events
        </Link>
      </div>
    );
  }

  return (
    <div
      className="animate-slide-up page-body"
      style={{
        maxWidth: '860px',
        margin: '0 auto',
        padding: 'clamp(24px, 5vw, 48px) clamp(16px, 4vw, 40px)',
      }}
    >
      {/* Back */}
      <Link href="/events" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: 'hsl(25 8% 46%)', marginBottom: '24px', fontWeight: 500 }}>
        <ChevronLeft size={16} aria-hidden="true" /> All Events
      </Link>

      {/* Hero */}
      <header style={{ marginBottom: '36px' }}>
        <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
          <span className={`badge ${event.isOpen ? 'badge-online' : 'badge-offline'}`}>
            {event.isOpen ? 'Registrations Open' : 'Registrations Closed'}
          </span>
          <span className="badge badge-primary">{event.category}</span>
        </div>
        <h1
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(2rem, 6vw, 3.2rem)',
            fontWeight: 700,
            color: 'hsl(25 15% 10%)',
            lineHeight: 1.1,
            marginBottom: '16px',
          }}
        >
          {event.name}
        </h1>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.9rem', color: 'hsl(25 8% 40%)' }}>
            <Calendar size={15} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            {formatDate(event.date)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '0.9rem', color: 'hsl(25 8% 40%)' }}>
            <MapPin size={15} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            {event.venue}
          </div>
        </div>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', alignItems: 'start' }}>

        {/* Ticket Tiers */}
        <section>
          <h2 className="section-title">
            <Tag size={18} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            Ticket Tiers
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {event.tiers.map((tier) => {
              const isSelected = selectedTier?.id === tier.id;
              return (
                <button
                  key={tier.id}
                  onClick={() => setSelectedTier(tier)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '16px 18px',
                    borderRadius: 'var(--radius-sm)',
                    border: `2px solid ${isSelected ? 'var(--color-primary)' : 'rgba(0,0,0,0.08)'}`,
                    background: isSelected ? 'var(--color-primary-light)' : 'hsl(0 0% 100%)',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'border-color 140ms ease, background 140ms ease',
                    width: '100%',
                  }}
                  aria-pressed={isSelected}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'hsl(25 15% 10%)', marginBottom: '3px' }}>
                      {tier.name}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'hsl(25 8% 52%)' }}>
                      Capacity: {tier.capacity}
                      {tier.soldCount !== undefined && ` · ${tier.capacity - tier.soldCount} remaining`}
                    </div>
                  </div>
                  <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.2rem', fontWeight: 700, color: isSelected ? 'var(--color-primary-hover)' : 'var(--color-text-primary)' }}>
                    {tier.price.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Registration Options */}
        <section>
          <h2 className="section-title">
            <Ticket size={18} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
            Register
          </h2>

          {!user && (
            <div className="alert alert-info" style={{ marginBottom: '16px' }}>
              <CheckCircle2 className="alert-icon" />
              <span>
                <Link href="/auth/login" style={{ color: 'var(--color-primary-hover)', fontWeight: 600 }}>Sign in</Link>
                {' '}or{' '}
                <Link href="/auth/register" style={{ color: 'var(--color-primary-hover)', fontWeight: 600 }}>register</Link>
                {' '}to book tickets.
              </span>
            </div>
          )}

          <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {/* Individual Ticket */}
            <Link
              href={`/checkout?eventId=${event.id}&tierId=${selectedTier?.id ?? ''}`}
              className="btn btn-primary"
              style={{ width: '100%', pointerEvents: (!event.isOpen || !selectedTier) ? 'none' : 'auto', opacity: (!event.isOpen || !selectedTier) ? 0.5 : 1 }}
            >
              <Ticket size={16} aria-hidden="true" />
              Book Individual Ticket
            </Link>

            {/* Group Registration */}
            <button
              className="btn btn-outline"
              style={{ width: '100%' }}
              onClick={() => router.push(`/groups/create?eventId=${event.id}`)}
              disabled={!event.isOpen || !user}
            >
              <Users size={16} aria-hidden="true" />
              Create Group Registration
            </button>

            <Link
              href={`/groups/join`}
              className="btn btn-ghost"
              style={{ width: '100%', textAlign: 'center' }}
            >
              <Users size={16} aria-hidden="true" />
              Join via Invite Link
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
