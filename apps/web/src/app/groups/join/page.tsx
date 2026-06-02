"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Users, Hash, Loader2, AlertCircle, CheckCircle2, ChevronLeft } from 'lucide-react';
import { useAuthStore, useAuthHeader } from '@/store/auth-store';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export default function JoinGroupPage() {
  const router = useRouter();
  const authHeader = useAuthHeader();
  const { user } = useAuthStore();

  const [inviteToken, setInviteToken] = useState('');
  const [isLoading, setIsLoading]     = useState(false);
  const [error, setError]             = useState<string | null>(null);
  const [success, setSuccess]         = useState(false);
  const [groupName, setGroupName]     = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteToken.trim()) return;
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`${API_URL}/groups/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({ inviteToken: inviteToken.trim() }),
      });
      const json = await res.json();
      if (json.success) {
        setSuccess(true);
        setGroupName(json.data?.name ?? 'the group');
        setTimeout(() => router.push('/checkout'), 2000);
      } else {
        setError(json.error?.message || 'Failed to join group. Check the invite token.');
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
          <span>You must <Link href="/auth/login" style={{ color: 'var(--color-primary-hover)', fontWeight: 600 }}>sign in</Link> to join a group.</span>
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
            Join Group
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'hsl(25 8% 46%)' }}>
            Enter the invite token shared by your group leader.
          </p>
        </header>

        {/* Success */}
        {success && (
          <div className="alert alert-success" style={{ marginBottom: '16px', flexDirection: 'column', gap: '6px' }} role="status">
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 className="alert-icon" />
              <span style={{ fontWeight: 700 }}>Joined {groupName}!</span>
            </div>
            <p style={{ fontSize: '0.82rem', opacity: 0.85 }}>Redirecting to checkout...</p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="alert alert-error" style={{ marginBottom: '16px' }} role="alert">
            <AlertCircle className="alert-icon" />
            <span>{error}</span>
          </div>
        )}

        {!success && (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <label htmlFor="invite-token-input" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'hsl(25 8% 36%)', letterSpacing: '0.04em', textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Hash size={13} aria-hidden="true" /> Invite Token
              </label>
              <input
                id="invite-token-input"
                className="input"
                type="text"
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                value={inviteToken}
                onChange={(e) => setInviteToken(e.target.value)}
                required
                disabled={isLoading}
                style={{ fontFamily: 'monospace', letterSpacing: '0.04em' }}
              />
            </div>

            <button
              id="join-group-btn"
              type="submit"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={isLoading || !inviteToken.trim()}
            >
              {isLoading
                ? <><Loader2 size={16} className="animate-spin" /> Joining...</>
                : <><Users size={16} /> Join Group</>
              }
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
