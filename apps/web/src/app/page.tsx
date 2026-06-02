"use client";

import React from 'react';
import Link from 'next/link';
import {
  Server,
  Layers,
  Monitor,
  Package,
  CheckCircle2,
  ArrowRight,
  Ticket,
  Activity,
  ScanLine,
} from 'lucide-react';

const TECH_STACK = [
  {
    Icon: Server,
    title: 'Backend Core',
    items: ['NestJS', 'Prisma ORM', 'PostgreSQL 16'],
  },
  {
    Icon: Layers,
    title: 'Backend Systems',
    items: ['Redis 7', 'BullMQ', 'Socket.io'],
  },
  {
    Icon: Monitor,
    title: 'Frontend Core',
    items: ['Next.js 16 (App Router)', 'React 19', 'Zustand'],
  },
  {
    Icon: Package,
    title: 'Shared Types',
    items: ['@vault/types', 'API Contract Layer', 'Monorepo (Turborepo)'],
  },
];

const ARCHITECTURES = [
  {
    label: 'Atomic Transactions',
    detail: '`prisma.$transaction()` anti-double-sell logic prevents race conditions at capacity limits.',
  },
  {
    label: 'Idempotent Webhooks',
    detail: 'Webhook idempotency keys block duplicate payment processing on retries.',
  },
  {
    label: 'Offline Credential Validation',
    detail: 'Cryptographically signed JWT QR codes verified on-device without network.',
  },
];

const QUICK_LINKS = [
  { href: '/checkout',  label: 'Buy Tickets',   Icon: Ticket,   desc: 'Reserve tickets for the event'      },
  { href: '/dashboard', label: 'Live Dashboard', Icon: Activity, desc: 'Real-time arena analytics'          },
  { href: '/scanner',   label: 'Gate Scanner',   Icon: ScanLine, desc: 'Scan QR credentials at entry gates' },
];

export default function Home() {
  return (
    <div
      className="animate-slide-up"
      style={{
        maxWidth: '900px',
        margin: '0 auto',
        padding: 'clamp(24px, 5vw, 56px) clamp(16px, 4vw, 40px)',
      }}
    >
      {/* ── Hero ────────────────────────────────────────────────────────── */}
      <header style={{ marginBottom: '48px' }}>
        <div style={{ marginBottom: '20px' }}>
          <span className="badge badge-primary">Academy Phase 1</span>
        </div>

        <h1
          style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'clamp(3rem, 8vw, 5.5rem)',
            fontWeight: 700,
            letterSpacing: '-0.02em',
            lineHeight: 1,
            color: 'hsl(25 15% 10%)',
            marginBottom: '16px',
          }}
        >
          VAULT
        </h1>

        <p
          style={{
            fontSize: 'clamp(0.95rem, 2.5vw, 1.1rem)',
            color: 'hsl(25 8% 46%)',
            maxWidth: '520px',
            lineHeight: 1.65,
            marginBottom: '32px',
          }}
        >
          The Golden Reference Ticketing and Registration Monorepo. Built for Infinito Sports Fest 2026.
        </p>

        <Link href="/checkout" className="btn btn-primary" style={{ width: 'auto', display: 'inline-flex' }}>
          Get Started
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </header>

      {/* ── Quick Navigation Cards ────────────────────────────────────── */}
      <section style={{ marginBottom: '48px' }}>
        <h2 className="section-title">
          Quick Access
        </h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '12px',
          }}
        >
          {QUICK_LINKS.map(({ href, label, Icon, desc }) => (
            <Link
              key={href}
              href={href}
              className="card"
              style={{ padding: '20px', display: 'block', textDecoration: 'none' }}
            >
              <Icon
                size={22}
                aria-hidden="true"
                style={{ color: 'var(--color-primary)', marginBottom: '12px' }}
              />
              <div
                style={{
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  color: 'hsl(25 15% 10%)',
                  marginBottom: '4px',
                }}
              >
                {label}
              </div>
              <div style={{ fontSize: '0.8rem', color: 'hsl(25 8% 46%)' }}>
                {desc}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ── Tech Stack ───────────────────────────────────────────────── */}
      <section style={{ marginBottom: '48px' }}>
        <h2 className="section-title">Operational Tech Stack</h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '12px',
          }}
        >
          {TECH_STACK.map(({ Icon, title, items }) => (
            <div key={title} className="tech-card">
              <Icon className="tech-card-icon" aria-hidden="true" />
              <div className="tech-card-title">{title}</div>
              <ul className="tech-card-list">
                {items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* ── Reference Architectures ──────────────────────────────────── */}
      <section style={{ marginBottom: '48px' }}>
        <h2 className="section-title">Reference Architectures</h2>
        <div className="card" style={{ padding: '0 24px' }}>
          {ARCHITECTURES.map(({ label, detail }) => (
            <div key={label} className="arch-item">
              <CheckCircle2 className="arch-icon" aria-hidden="true" />
              <div>
                <span style={{ fontWeight: 600 }}>{label}:</span>{' '}
                <span style={{ color: 'hsl(25 8% 46%)' }}>{detail}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
