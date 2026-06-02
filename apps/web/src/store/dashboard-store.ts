"use client";

import { create } from 'zustand';

export interface DashboardStats {
  totalSales: number;
  ticketsSold: number;
  capacityRemaining: number;
  checkedIn: number;
  liveFeed: Array<{
    id: string;
    type: 'SALE' | 'CHECKIN';
    message: string;
    timestamp: string;
  }>;
}

interface DashboardState extends DashboardStats {
  setInitialStats: (stats: Omit<DashboardStats, 'liveFeed'>) => void;
  addSale: (amount: number, ticketId: string) => void;
  addCheckin: (ticketId: string) => void;
}

export const useDashboardStore = create<DashboardState>((set) => ({
  totalSales: 0,
  ticketsSold: 0,
  capacityRemaining: 5000,
  checkedIn: 0,
  liveFeed: [],
  setInitialStats: (stats) => set({ ...stats }),
  addSale: (amount, ticketId) => set((state) => ({
    totalSales: state.totalSales + amount,
    ticketsSold: state.ticketsSold + 1,
    capacityRemaining: Math.max(0, state.capacityRemaining - 1),
    liveFeed: [
      {
        id: `sale-${ticketId}-${Date.now()}`,
        type: 'SALE',
        message: `🎟️ Ticket Confirmed: ${ticketId} (+$${amount.toFixed(2)})`,
        timestamp: new Date().toLocaleTimeString(),
      },
      ...state.liveFeed.slice(0, 19),
    ],
  })),
  addCheckin: (ticketId) => set((state) => ({
    checkedIn: state.checkedIn + 1,
    liveFeed: [
      {
        id: `checkin-${ticketId}-${Date.now()}`,
        type: 'CHECKIN',
        message: `🛡️ Gate Entry GRANTED: ${ticketId}`,
        timestamp: new Date().toLocaleTimeString(),
      },
      ...state.liveFeed.slice(0, 19),
    ],
  })),
}));
