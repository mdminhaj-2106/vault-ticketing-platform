"use client";

import React from 'react';
import { useDashboardStore } from '@/store/dashboard-store';
import { useArenaSocket } from '@/hooks/useArenaSocket';

export default function DashboardPage() {
  useArenaSocket();
  const { totalSales, ticketsSold, capacityRemaining, checkedIn, liveFeed } = useDashboardStore();

  return (
    <main style={{ padding: 'var(--space-8)' }}>
      <div className="glow-effect" />
      
      <header style={{ width: '100%', maxWidth: '1200px', marginBottom: 'var(--space-8)' }}>
        <h1 style={{ fontSize: '2.5rem', fontFamily: 'var(--font-display)', color: '#fff' }}>🏟️ Arena Live Tracker</h1>
        <p style={{ color: 'hsl(var(--text-secondary))' }}>Real-time statistics streaming directly from gate scanners & queue processors</p>
      </header>

      {/* Analytics Cards */}
      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 'var(--space-4)', width: '100%', maxWidth: '1200px', marginBottom: 'var(--space-8)' }}>
        <div className="card" style={{ padding: 'var(--space-6)' }}>
          <span style={{ fontSize: '0.85rem', color: 'hsl(var(--text-secondary))' }}>Total Revenue</span>
          <h2 style={{ fontSize: '2rem', marginTop: 'var(--space-2)', color: 'hsl(var(--primary))' }}>${totalSales.toLocaleString()}</h2>
        </div>
        <div className="card" style={{ padding: 'var(--space-6)' }}>
          <span style={{ fontSize: '0.85rem', color: 'hsl(var(--text-secondary))' }}>Tickets Purchased</span>
          <h2 style={{ fontSize: '2rem', marginTop: 'var(--space-2)' }}>{ticketsSold}</h2>
        </div>
        <div className="card" style={{ padding: 'var(--space-6)' }}>
          <span style={{ fontSize: '0.85rem', color: 'hsl(var(--text-secondary))' }}>Remaining Capacity</span>
          <h2 style={{ fontSize: '2rem', marginTop: 'var(--space-2)', color: 'hsl(var(--warning))' }}>{capacityRemaining}</h2>
        </div>
        <div className="card" style={{ padding: 'var(--space-6)' }}>
          <span style={{ fontSize: '0.85rem', color: 'hsl(var(--text-secondary))' }}>Active Check-ins</span>
          <h2 style={{ fontSize: '2rem', marginTop: 'var(--space-2)', color: 'hsl(var(--accent))' }}>{checkedIn}</h2>
        </div>
      </section>

      {/* Real-time Activity Feed */}
      <section className="card" style={{ width: '100%', maxWidth: '1200px', padding: 'var(--space-6)' }}>
        <h3 style={{ marginBottom: 'var(--space-4)', fontFamily: 'var(--font-display)', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="live-badge" style={{
            width: '8px',
            height: '8px',
            background: 'hsl(var(--accent))',
            borderRadius: '50%',
            display: 'inline-block',
            animation: 'pulseGlow 1.5s infinite'
          }} /> Live Feed Log
        </h3>
        
        {liveFeed.length === 0 ? (
          <p style={{ color: 'hsl(var(--text-tertiary))', textAlign: 'center', padding: 'var(--space-6)' }}>Waiting for transactions or check-in scans...</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', maxHeight: '350px', overflowY: 'auto' }}>
            {liveFeed.map((item) => (
              <div 
                key={item.id} 
                style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center', 
                  padding: 'var(--space-3)', 
                  background: 'rgba(255, 255, 255, 0.02)', 
                  border: '1px solid var(--glass-border)', 
                  borderRadius: 'var(--radius-sm)' 
                }}
              >
                <span style={{ fontSize: '0.9rem', fontFamily: 'monospace' }}>{item.message}</span>
                <span style={{ fontSize: '0.8rem', color: 'hsl(var(--text-tertiary))' }}>{item.timestamp}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
