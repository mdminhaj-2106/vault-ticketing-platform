"use client";

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface TicketItem {
  id: string;
  referenceCode: string;
  status: string;
  createdAt: string;
  user: {
    name: string;
    email: string;
  };
  event: {
    name: string;
  };
  tier: {
    name: string;
  };
  group?: {
    name: string;
  } | null;
  credentialToken?: {
    scanCount: number;
    lastScannedAt?: string | null;
  } | null;
}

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
  tickets: TicketItem[];
}

interface DashboardState extends DashboardStats {
  setInitialStats: (stats: Omit<DashboardStats, 'liveFeed' | 'tickets'>) => void;
  setInitialTickets: (tickets: TicketItem[]) => void;
  addSale: (amount: number, ticket: TicketItem) => void;
  addCheckin: (ticketId: string, scanCount: number, lastScannedAt: string) => void;
}

export const useDashboardStore = create<DashboardState>()(
  persist(
    (set) => ({
      totalSales: 0,
      ticketsSold: 0,
      capacityRemaining: 5000,
      checkedIn: 0,
      liveFeed: [],
      tickets: [],
      setInitialStats: (stats) => set({ ...stats }),
      setInitialTickets: (tickets) => set({ tickets }),
      addSale: (amount, ticket) => set((state) => {
        const exists = state.tickets.some((t) => t.id === ticket.id);
        const updatedTickets = exists
          ? state.tickets.map((t) => (t.id === ticket.id ? ticket : t))
          : [ticket, ...state.tickets];

        return {
          totalSales: state.totalSales + amount,
          ticketsSold: state.ticketsSold + 1,
          capacityRemaining: Math.max(0, state.capacityRemaining - 1),
          tickets: updatedTickets,
          liveFeed: [
            {
              id: `sale-${ticket.id}-${Date.now()}`,
              type: 'SALE',
              message: `🎟️ Ticket Confirmed: ${ticket.referenceCode} (+$${amount.toFixed(2)})`,
              timestamp: new Date().toLocaleTimeString(),
            },
            ...state.liveFeed.slice(0, 19),
          ],
        };
      }),
      addCheckin: (ticketId, scanCount, lastScannedAt) => set((state) => {
        const updatedTickets = state.tickets.map((t) => {
          if (t.id === ticketId) {
            return {
              ...t,
              credentialToken: t.credentialToken
                ? {
                    ...t.credentialToken,
                    scanCount,
                    lastScannedAt,
                  }
                : {
                    scanCount,
                    lastScannedAt,
                  },
            };
          }
          return t;
        });

        const targetTicket = state.tickets.find((t) => t.id === ticketId);
        const code = targetTicket ? targetTicket.referenceCode : ticketId;
        const isNewCheckin = !targetTicket || !targetTicket.credentialToken || targetTicket.credentialToken.scanCount === 0;

        return {
          checkedIn: isNewCheckin ? state.checkedIn + 1 : state.checkedIn,
          tickets: updatedTickets,
          liveFeed: [
            {
              id: `checkin-${ticketId}-${Date.now()}`,
              type: 'CHECKIN',
              message: `🛡️ Gate Entry GRANTED: ${code} (Scan #${scanCount})`,
              timestamp: new Date().toLocaleTimeString(),
            },
            ...state.liveFeed.slice(0, 19),
          ],
        };
      }),
    }),
    {
      name: 'vault-dashboard',
    }
  )
);
