"use client";

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Calendar, MapPin, Tag, ChevronRight, Loader2, AlertCircle, Filter } from 'lucide-react';

interface TicketTier {
  id: string;
  name: string;
  price: number;
  capacity: number;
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

const CATEGORY_OPTIONS = ['All', 'Sports', 'Music', 'Conference', 'Workshop', 'Festival'];

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function minPrice(tiers: TicketTier[]) {
  if (!tiers?.length) return null;
  return Math.min(...tiers.map((t) => t.price));
}

export default function EventsPage() {
  const [events, setEvents]       = useState<VaultEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError]         = useState<string | null>(null);
  const [category, setCategory]   = useState('All');
  const [showOpen, setShowOpen]   = useState<'all' | 'open' | 'closed'>('all');

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (category !== 'All') params.set('category', category);
        if (showOpen === 'open') params.set('isOpen', 'true');
        if (showOpen === 'closed') params.set('isOpen', 'false');
        const res = await fetch(`${API_URL}/events?${params.toString()}`);
        const json = await res.json();
        if (json.success) setEvents(json.data);
        else setError(json.error?.message || 'Failed to load events.');
      } catch {
        setError('Cannot reach events API. Is the backend running?');
      } finally {
        setIsLoading(false);
      }
    }
    void load();
  }, [category, showOpen]);

  return (
    <div
      className="animate-slide-up page-body"
      style={{
        maxWidth: '1000px',
        margin: '0 auto',
        padding: 'clamp(24px, 5vw, 48px) clamp(16px, 4vw, 40px)',
      }}
    >
      {/* Header */}
      <header className="page-header">
        <h1 className="page-title">
          <Calendar size={28} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
          Events
        </h1>
        <p className="page-subtitle">Browse and register for upcoming events.</p>
      </header>

      {/* Filters */}
      <section
        aria-label="Event filters"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '10px',
          marginBottom: '28px',
          alignItems: 'center',
        }}
      >
        <Filter size={16} style={{ color: 'hsl(25 8% 46%)', flexShrink: 0 }} aria-hidden="true" />

        {/* Category filter */}
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {CATEGORY_OPTIONS.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`badge${category === cat ? ' badge-primary' : ''}`}
              style={{
                cursor: 'pointer',
                background: category === cat ? undefined : 'transparent',
                borderColor: category === cat ? undefined : 'rgba(0,0,0,0.12)',
                color: category === cat ? undefined : 'hsl(25 8% 46%)',
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Open/Closed filter */}
        <div style={{ display: 'flex', gap: '6px', marginLeft: 'auto' }}>
          {(['all', 'open', 'closed'] as const).map((v) => (
            <button
              key={v}
              onClick={() => setShowOpen(v)}
              className="badge"
              style={{
                cursor: 'pointer',
                background: showOpen === v ? 'var(--color-primary-light)' : 'transparent',
                borderColor: showOpen === v ? 'color-mix(in srgb, var(--color-primary) 30%, var(--color-primary-light))' : 'rgba(0,0,0,0.12)',
                color: showOpen === v ? 'var(--color-primary-hover)' : 'hsl(25 8% 46%)',
                textTransform: 'capitalize',
              }}
            >
              {v}
            </button>
          ))}
        </div>
      </section>

      {/* Loading */}
      {isLoading && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '64px 0' }}>
          <Loader2 size={28} className="animate-spin" style={{ color: 'var(--color-primary)' }} aria-label="Loading events" />
        </div>
      )}

      {/* Error */}
      {!isLoading && error && (
        <div className="alert alert-error" role="alert">
          <AlertCircle className="alert-icon" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Empty */}
      {!isLoading && !error && events.length === 0 && (
        <div
          style={{
            textAlign: 'center',
            padding: '64px 0',
            color: 'hsl(25 8% 56%)',
            fontSize: '0.9rem',
            fontStyle: 'italic',
          }}
        >
          No events found for the selected filters.
        </div>
      )}

      {/* Event Cards Grid */}
      {!isLoading && !error && events.length > 0 && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: '16px',
          }}
          aria-label="Events list"
        >
          {events.map((event) => {
            const price = minPrice(event.tiers);
            return (
              <Link
                key={event.id}
                href={`/events/${event.slug}`}
                style={{ textDecoration: 'none', display: 'block' }}
              >
                <article
                  className="card"
                  style={{ padding: '20px 24px', height: '100%', display: 'flex', flexDirection: 'column', gap: '12px' }}
                >
                  {/* Status + Category badges */}
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <span
                      className={`badge ${event.isOpen ? 'badge-online' : 'badge-offline'}`}
                      style={{ fontSize: '0.65rem' }}
                    >
                      {event.isOpen ? 'Open' : 'Closed'}
                    </span>
                    <span className="badge badge-primary" style={{ fontSize: '0.65rem' }}>
                      {event.category}
                    </span>
                  </div>

                  {/* Event name */}
                  <h2
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: '1.25rem',
                      fontWeight: 700,
                      color: 'hsl(25 15% 10%)',
                      lineHeight: 1.2,
                    }}
                  >
                    {event.name}
                  </h2>

                  {/* Date + Venue */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.825rem', color: 'hsl(25 8% 46%)' }}>
                      <Calendar size={13} aria-hidden="true" />
                      {formatDate(event.date)}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.825rem', color: 'hsl(25 8% 46%)' }}>
                      <MapPin size={13} aria-hidden="true" />
                      {event.venue}
                    </div>
                  </div>

                  {/* Price + Arrow */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'auto', paddingTop: '12px', borderTop: '1px solid rgba(0,0,0,0.06)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: 'hsl(25 8% 46%)' }}>
                      <Tag size={13} aria-hidden="true" />
                      {price !== null
                        ? `From ${price.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })}`
                        : 'See tiers'
                      }
                    </div>
                    <ChevronRight size={16} style={{ color: 'var(--color-accent)' }} aria-hidden="true" />
                  </div>
                </article>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
