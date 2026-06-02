"use client";

import { create } from 'zustand';
import Dexie, { type Table } from 'dexie';

// 1. Local Database Definition
class ScannerDatabase extends Dexie {
  scans!: Table<{
    id?: number;
    ticketId: string;
    scannedAt: number;
    scannerUserId: string;
    syncStatus: 'PENDING' | 'SYNCING' | 'FAILED';
  }>;

  constructor() {
    super('VaultScannerDB');
    this.version(1).stores({
      scans: '++id, ticketId, scannedAt, syncStatus',
    });
  }
}

export const db = new ScannerDatabase();

interface ScannerState {
  isOffline: boolean;
  publicKey: string | null;
  outboxCount: number;
  lastScanStatus: 'SUCCESS' | 'WARNING' | 'CONFLICT' | null;
  lastScanMessage: string | null;
  setNetworkState: (isOffline: boolean) => void;
  setPublicKey: (key: string) => void;
  updateOutboxCount: () => Promise<void>;
  registerScan: (ticketId: string, scannerUserId: string) => Promise<boolean>;
  syncOutbox: () => Promise<void>;
}

export const useScannerStore = create<ScannerState>((set, get) => ({
  isOffline: false,
  publicKey: null,
  outboxCount: 0,
  lastScanStatus: null,
  lastScanMessage: null,
  setNetworkState: (isOffline) => set({ isOffline }),
  setPublicKey: (publicKey) => set({ publicKey }),
  updateOutboxCount: async () => {
    const count = await db.scans.where('syncStatus').equals('PENDING').count();
    set({ outboxCount: count });
  },
  registerScan: async (ticketId, scannerUserId) => {
    const scannedAt = Date.now();
    
    // Check local duplicate check
    const existing = await db.scans.where('ticketId').equals(ticketId).first();
    if (existing) {
      set({
        lastScanStatus: 'CONFLICT',
        lastScanMessage: `❌ DOUBLE CHECK-IN: Ticket ${ticketId} scanned locally already!`,
      });
      return false;
    }

    // Save to local IndexedDB outbox
    await db.scans.add({
      ticketId,
      scannedAt,
      scannerUserId,
      syncStatus: 'PENDING',
    });
    await get().updateOutboxCount();

    set({
      lastScanStatus: 'SUCCESS',
      lastScanMessage: `✅ Ticket ${ticketId.slice(0, 8)} Scanned & Buffered Locally!`,
    });

    if (!get().isOffline) {
      void get().syncOutbox();
    }
    return true;
  },
  syncOutbox: async () => {
    const pendingScans = await db.scans.where('syncStatus').equals('PENDING').toArray();
    if (pendingScans.length === 0) return;

    // Transition state
    await db.scans.where('syncStatus').equals('PENDING').modify({ syncStatus: 'SYNCING' });

    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/credentials/scan/batch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scans: pendingScans.map((s) => ({
            ticketId: s.ticketId,
            scannedAt: s.scannedAt,
            scannerUserId: s.scannerUserId,
          })),
        }),
      });

      const res = await response.json();
      if (res.success) {
        // Delete successfully synced records
        const successTicketIds = pendingScans.map((s) => s.ticketId);
        await db.scans.where('ticketId').anyOf(successTicketIds).delete();
      } else {
        await db.scans.where('syncStatus').equals('SYNCING').modify({ syncStatus: 'FAILED' });
      }
    } catch {
      await db.scans.where('syncStatus').equals('SYNCING').modify({ syncStatus: 'FAILED' });
    } finally {
      await get().updateOutboxCount();
    }
  },
}));
