"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/store/auth-store';
import { LogIn, Eye, EyeOff, AlertCircle, Loader2 } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const { login, isLoading, error, clearError } = useAuthStore();

  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]     = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearError();
    const ok = await login(email, password);
    if (ok) router.push('/');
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
            <LogIn size={22} style={{ color: 'var(--color-primary)' }} aria-hidden="true" />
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
            Welcome back
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'hsl(25 8% 46%)' }}>
            Sign in to your Vault account
          </p>
        </header>

        {/* Error */}
        {error && (
          <div className="alert alert-error" style={{ marginBottom: '20px' }} role="alert">
            <AlertCircle className="alert-icon" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label
              htmlFor="login-email"
              style={{ fontSize: '0.8rem', fontWeight: 600, color: 'hsl(25 8% 36%)', letterSpacing: '0.04em', textTransform: 'uppercase' }}
            >
              Email
            </label>
            <input
              id="login-email"
              className="input"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={isLoading}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <label
              htmlFor="login-password"
              style={{ fontSize: '0.8rem', fontWeight: 600, color: 'hsl(25 8% 36%)', letterSpacing: '0.04em', textTransform: 'uppercase' }}
            >
              Password
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="login-password"
                className="input"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={isLoading}
                style={{ paddingRight: '48px' }}
              />
              <button
                type="button"
                onClick={() => setShowPw(!showPw)}
                style={{
                  position: 'absolute',
                  right: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'hsl(25 8% 56%)',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '4px',
                }}
                aria-label={showPw ? 'Hide password' : 'Show password'}
              >
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            id="login-submit"
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '4px' }}
            disabled={isLoading || !email || !password}
          >
            {isLoading ? (
              <><Loader2 size={16} className="animate-spin" aria-hidden="true" /> Signing in...</>
            ) : (
              <><LogIn size={16} aria-hidden="true" /> Sign In</>
            )}
          </button>
        </form>

        <hr className="divider" />

        <p style={{ textAlign: 'center', fontSize: '0.875rem', color: 'hsl(25 8% 46%)' }}>
          No account?{' '}
          <Link
            href="/auth/register"
            style={{ color: 'var(--color-primary-hover)', fontWeight: 600, textDecoration: 'none' }}
          >
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
