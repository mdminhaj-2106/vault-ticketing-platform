"use client";

export default function Home() {
  return (
    <main>
      <div className="glow-effect" />
      
      <div className="card">
        <header style={{ marginBottom: 'var(--space-6)', textAlign: 'center' }}>
          <span style={{
            fontSize: '0.85rem',
            fontWeight: '600',
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: 'hsl(var(--accent))',
            border: '1px solid hsla(var(--accent), 0.2)',
            padding: 'var(--space-1) var(--space-3)',
            borderRadius: 'var(--radius-full)',
            background: 'hsla(var(--accent), 0.05)'
          }}>
            Academy Phase 1
          </span>
          <h1 style={{ marginTop: 'var(--space-4)', fontSize: '2.5rem', fontFamily: 'var(--font-display)' }}>
            VAULT
          </h1>
          <p style={{ color: 'hsl(var(--text-secondary))', fontSize: '1.05rem', marginTop: 'var(--space-2)' }}>
            The Golden Reference Ticketing & Registration Monorepo
          </p>
        </header>

        <section style={{ marginBottom: 'var(--space-6)' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: 'var(--space-3)', fontFamily: 'var(--font-display)' }}>
            ⚡ Operational Tech Stack
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-3)' }}>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
              <strong style={{ color: 'hsl(var(--primary))' }}>Backend Core</strong>
              <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-secondary))', marginTop: '4px' }}>
                NestJS • Prisma • PostgreSQL 16
              </p>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
              <strong style={{ color: 'hsl(var(--accent))' }}>Backend Systems</strong>
              <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-secondary))', marginTop: '4px' }}>
                Redis 7 • BullMQ • Socket.io
              </p>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
              <strong style={{ color: 'hsl(var(--accent))' }}>Frontend Core</strong>
              <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-secondary))', marginTop: '4px' }}>
                Next.js 16 (App Router) • Zustand
              </p>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: 'var(--space-3)', borderRadius: 'var(--radius-md)', border: '1px solid var(--glass-border)' }}>
              <strong style={{ color: 'hsl(var(--primary))' }}>Shared Types</strong>
              <p style={{ fontSize: '0.85rem', color: 'hsl(var(--text-secondary))', marginTop: '4px' }}>
                @vault/types (API Contract)
              </p>
            </div>
          </div>
        </section>

        <section style={{ marginBottom: 'var(--space-8)' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: 'var(--space-3)', fontFamily: 'var(--font-display)' }}>
            🎓 Reference Architectures
          </h2>
          <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            <li style={{ fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: 'hsl(var(--success))' }}>✓</span> <strong>Atomic Transactions:</strong> `prisma.$transaction()` anti-double-sell logic.
            </li>
            <li style={{ fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: 'hsl(var(--success))' }}>✓</span> <strong>Idempotent Webhooks:</strong> Webhook idempotency protection.
            </li>
            <li style={{ fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: 'hsl(var(--success))' }}>✓</span> <strong>Offline Credential Validation:</strong> Cryptographically signed JWT QR scanning.
            </li>
          </ul>
        </section>

        <footer style={{ display: 'flex', justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={() => alert('Starting Vault development!')}>
            Initialize Academy Workspace
          </button>
        </footer>
      </div>
    </main>
  );
}
