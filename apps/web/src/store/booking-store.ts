"use client";

import { create } from 'zustand';

interface BookingState {
  eventId: string | null;
  tierId: string | null;
  quantity: number;
  isProcessing: boolean;
  error: string | null;
  setSelection: (eventId: string, tierId: string) => void;
  setQuantity: (qty: number) => void;
  setProcessing: (processing: boolean) => void;
  setError: (err: string | null) => void;
  reset: () => void;
}

export const useBookingStore = create<BookingState>((set) => ({
  eventId: null,
  tierId: null,
  quantity: 1,
  isProcessing: false,
  error: null,
  setSelection: (eventId, tierId) => set({ eventId, tierId, error: null }),
  setQuantity: (qty) => set({ quantity: Math.max(1, qty) }),
  setProcessing: (isProcessing) => set({ isProcessing }),
  setError: (error) => set({ error }),
  reset: () => set({ eventId: null, tierId: null, quantity: 1, isProcessing: false, error: null }),
}));
