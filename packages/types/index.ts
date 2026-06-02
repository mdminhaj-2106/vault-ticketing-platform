/**
 * Foundational API Contracts and TypeScript types.
 * Acts as the absolute single source of truth (SSOT) between NestJS API and Next.js Web layers.
 */

// User roles mapped directly to the RBAC requirements
export type UserRole = 'ADMIN' | 'SCANNER' | 'BUYER';

// Ticket states within the ticketing lifecycle
export type TicketStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REFUNDED';

// Transaction states for payment gateway records
export type TransactionStatus = 'INITIATED' | 'SUCCESS' | 'FAILED' | 'RECONCILED';

// Standardized HTTP Response Envelope to prevent ad-hoc styling across frontend requests
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  timestamp: string;
  requestId: string;
}

// WebSocket Event Names - mapped to `/arena` namespace and standard admin events
export const WsEvents = {
  // Admin monitoring actions
  TICKET_CONFIRMED: 'ticket.confirmed',
  CREDENTIAL_SCANNED: 'credential.scanned',
} as const;

// Base Models for Event Registration details
export interface EventSummary {
  id: string;
  name: string;
  slug: string;
  date: string;
  venue: string;
  capacity: number;
  ticketPrice: number;
  isGroupEvent: boolean;
  groupSizeMin?: number;
  groupSizeMax?: number;
  isOpen: boolean;
  category: string;
}
