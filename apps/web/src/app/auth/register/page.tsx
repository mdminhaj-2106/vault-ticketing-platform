"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { UserPlus, Eye, EyeOff, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const { register, isLoading, error, clearError } = useAuthStore();

  const [name, setName]         = useState('');
  const [email, setEmail]       = useState('');
  const [phone, setPhone]       = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]     = useState(false);
  const [success, setSuccess]   = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    const ok = await register(email, password, name, phone || undefined);
    if (ok) {
      setSuccess(true);
      setTimeout(() => router.push('/auth/login'), 1800);
    }
  };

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
      <div className="card" style={{ width: '100%', maxWidth: '420px', padding: 'clamp(28px, 6vw, 44px)' }}>

        {/* Header */}
        <header style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: '12px',
              background: 'var(--color-primary-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
            }}
          >
            <UserPlus size={22} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
          </div>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(1.6rem, 5vw, 2rem)',
              fontWeight: 700,
              color: 'hsl(25 15% 10%)',
              lineHeight: 1.1,
              marginBottom: '6px',
            }}
          >
            Create account
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'hsl(25 8% 46%)' }}>
            Join Vault to register for events
          </p>
        </header>

        {/* Error */}
        {error && (
          <div className="alert alert-error" style={{ marginBottom: '20px' }} role="alert">
            <AlertCircle className="alert-icon" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Success */}
        {success && (
          <div className="alert alert-success" style={{ marginBottom: '20px' }} role="status">
            <CheckCircle2 className="alert-icon" aria-hidden="true" />
            <span>Account created! Redirecting to login...</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label
              htmlFor="reg-name"
              style={{ fontSize: '0.8rem', fontWeight: 600, color: 'hsl(25 8% 36%)', letterSpacing: '0.04em', textTransform: 'uppercase' }}
            >
              Full Name
            </label>
            <input
              id="reg-name"
              className="input"
              type="text"
              autoComplete="name"
              placeholder="John Doe"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              disabled={isLoading || success}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label
              htmlFor="reg-email"
              style={{ fontSize: '0.8rem', fontWeight: 600, color: 'hsl(25 8% 36%)', letterSpacing: '0.04em', textTransform: 'uppercase' }}
            >
              Email
            </label>
            <input
              id="reg-email"
              className="input"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isLoading || success}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label
              htmlFor="reg-phone"
              style={{
                fontSize: '0.8rem', fontWeight: 600, color: 'hsl(25 8% 36%)', letterSpacing: '0.04em', textTransform: 'uppercase',
                display: 'flex', justifyContent: 'space-between',
              }}
            >
              Phone <span style={{ fontWeight: 400, textTransform: 'none', letterSpacing: 0 }}>Optional</span>
            </label>
            <input
              id="reg-phone"
              className="input"
              type="tel"
              autoComplete="tel"
              placeholder="+91 98765 43210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={isLoading || success}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label
              htmlFor="reg-password"
              style={{ fontSize: '0.8rem', fontWeight: 600, color: 'hsl(25 8% 36%)', letterSpacing: '0.04em', textTransform: 'uppercase' }}
            >
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="reg-password"
                className="input"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="Min. 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={8}
                disabled={isLoading || success}
                style={{ paddingRight: '48px' }}
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                style={{
                  position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
                  background: 'none', border: 'none', cursor: 'pointer', color: 'hsl(25 8% 56%)',
                  display: 'flex', alignItems: 'center', padding: '4px',
                }}
                aria-label={showPw ? 'Hide password' : 'Show password'}
              >
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            id="register-submit"
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '4px' }}
            disabled={isLoading || success || !name || !email || !password}
          >
            {isLoading ? (
              <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Creating account...</>
            ) : (
              <><UserPlus size={16} aria-hidden="true" /> Create Account</>
            )}
          </button>
        </form>

        <hr className="divider" />

        <p style={{ textAlign: 'center', fontSize: '0.875rem', color: 'hsl(25 8% 46%)' }}>
          Already have an account?{' '}
          <Link href="/auth/login" style={{ color: 'var(--color-primary-hover)', fontWeight: 600, textDecoration: 'none' }}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
