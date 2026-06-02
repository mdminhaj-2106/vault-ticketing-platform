"use client";

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Users, Loader2, AlertCircle, CheckCircle2, ChevronLeft } from 'lucide-react';
import { useAuthStore, useAuthHeader } from '@/store/auth-store';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

function CreateGroupContent() {
  const params = useSearchParams();
  const eventId = params.get('eventId') ?? '';
  const authHeader = useAuthHeader();
  const { user } = useAuthStore();

  const [groupName, setGroupName]   = useState('');
  const [isLoading, setIsLoading]   = useState(false);
  const [error, setError]           = useState<string | null>(null);
  const [result, setResult]         = useState<{ inviteToken: string; memberCount: number } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim() || !eventId) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`${API_URL}/groups/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({ eventId, name: groupName.trim() }),
      });
      const json = await res.json();
      if (json.success) {
        setResult({ inviteToken: json.data.inviteToken, memberCount: json.data.memberCount });
      } else {
        setError(json.error?.message || 'Failed to create group.');
      }
    } catch {
      setError('Cannot reach the API. Is the backend running?');
    } finally {
      setIsLoading(false);
    }
  };

  if (!user) {
    return (
      <div style={{ maxWidth: '480px', margin: '48px auto', padding: '0 24px' }}>
        <div className="alert alert-info">
          <AlertCircle className="alert-icon" />
          <span>You must <Link href="/auth/login" style={{ color: 'var(--color-primary-hover)', fontWeight: 600 }}>sign in</Link> to create a group.</span>
        </div>
      </div>
    );
  }

  return (
    <div
      className="animate-slide-up page-body"
      style={{
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: 'clamp(24px, 5vw, 56px) clamp(16px, 4vw, 32px)',
      }}
    >
      <div className="card" style={{ width: '100%', maxWidth: '460px', padding: 'clamp(24px, 6vw, 40px)' }}>

        <Link href="/events" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: 'hsl(25 8% 46%)', marginBottom: '24px', fontWeight: 500 }}>
          <ChevronLeft size={16} /> Back to Events
        </Link>

        <header style={{ marginBottom: '28px' }}>
          <div style={{ width: 48, height: 48, borderRadius: '12px', background: 'var(--color-primary-light)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '16px' }}>
            <Users size={22} style={{ color: 'var(--color-primary)' }} />
          </div>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'clamp(1.6rem, 5vw, 2rem)', fontWeight: 700, color: 'hsl(25 15% 10%)', lineHeight: 1.1, marginBottom: '6px' }}>
            Create Group
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'hsl(25 8% 46%)' }}>
            Create a group and share the invite token with your team.
          </p>
        </header>

        {/* Success */}
        {result && (
          <div style={{ marginBottom: '20px' }}>
            <div className="alert alert-success" style={{ flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 className="alert-icon" />
                <span style={{ fontWeight: 700 }}>Group created!</span>
              </div>
              <div style={{ fontSize: '0.85rem' }}>
                <p style={{ marginBottom: '8px' }}>Share this invite token with your team:</p>
                <code
                  style={{
                    display: 'block',
                    padding: '10px 14px',
                    background: 'rgba(0,0,0,0.06)',
                    borderRadius: '6px',
                    fontFamily: 'monospace',
                    fontSize: '0.95rem',
                    fontWeight: 700,
                    wordBreak: 'break-all',
                    letterSpacing: '0.02em',
                    color: 'hsl(25 15% 10%)',
                  }}
                  id="invite-token"
                >
                  {result.inviteToken}
                </code>
              </div>
              <p style={{ fontSize: '0.78rem', opacity: 0.8 }}>
                Members: {result.memberCount} · Proceed to checkout to complete registration.
              </p>
            </div>
            <Link href="/checkout" className="btn btn-primary" style={{ width: '100%', marginTop: '12px', display: 'flex' }}>
              Proceed to Checkout
            </Link>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="alert alert-error" style={{ marginBottom: '16px' }} role="alert">
            <AlertCircle className="alert-icon" />
            <span>{error}</span>
          </div>
        )}

        {!result && (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label htmlFor="group-name" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'hsl(25 8% 36%)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
                Group Name
              </label>
              <input
                id="group-name"
                className="input"
                type="text"
                placeholder="Ace Smashers"
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                required
                disabled={isLoading}
                maxLength={60}
              />
            </div>

            <button
              id="create-group-btn"
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={isLoading || !groupName.trim() || !eventId}
            >
              {isLoading
                ? <><Loader2 size={16} className="animate-spin" /> Creating group...</>
                : <><Users size={16} /> Create Group</>
              }
            </button>

            {!eventId && (
              <p style={{ fontSize: '0.78rem', color: 'hsl(0 52% 42%)', textAlign: 'center' }}>
                No event selected. Go back to Events to pick an event.
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

export default function CreateGroupPage() {
  return (
    <Suspense fallback={<div className="page-body" />}>
      <CreateGroupContent />
    </Suspense>
  );
}
