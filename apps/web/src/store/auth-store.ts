import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useMemo } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'SCANNER' | 'BUYER';
}

interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  isLoading: boolean;
  error: string | null;
  // Actions
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string, name: string, phone?: string) => Promise<boolean>;
  logout: () => void;
  setError: (error: string | null) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      isLoading: false,
      error: null,

      login: async (email, password) => {
        set({ isLoading: true, error: null });
        try {
          const res = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include', // persist refreshToken cookie
            body: JSON.stringify({ email, password }),
          });
          const json = await res.json();
          if (json.success) {
            set({
              user: json.data.user,
              accessToken: json.data.accessToken,
              isLoading: false,
              error: null,
            });
            return true;
          } else {
            set({ error: json.error?.message || 'Login failed.', isLoading: false });
            return false;
          }
        } catch {
          set({ error: 'Cannot reach authentication server.', isLoading: false });
          return false;
        }
      },

      register: async (email, password, name, phone) => {
        set({ isLoading: true, error: null });
        try {
          const res = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, name, phone }),
          });
          const json = await res.json();
          if (json.success) {
            set({ isLoading: false, error: null });
            return true;
          } else {
            set({ error: json.error?.message || 'Registration failed.', isLoading: false });
            return false;
          }
        } catch {
          set({ error: 'Cannot reach authentication server.', isLoading: false });
          return false;
        }
      },

      logout: () => {
        set({ user: null, accessToken: null, error: null });
      },

      setError: (error) => set({ error }),
      clearError: () => set({ error: null }),
    }),
    {
      name: 'vault-auth',
      // Only persist user and token — not loading/error state
      partialize: (state) => ({ user: state.user, accessToken: state.accessToken }),
    }
  )
);

/** Convenience hook for auth header */
export function useAuthHeader(): Record<string, string> {
  const token = useAuthStore((s) => s.accessToken);
  return useMemo(() => {
    if (!token) return {} as Record<string, string>;
    return { Authorization: `Bearer ${token}` } as Record<string, string>;
  }, [token]);
}
