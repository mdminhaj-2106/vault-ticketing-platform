"use client";

import { create } from 'zustand';
import Dexie, { type Table } from 'dexie';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

async function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(input: RequestInfo, init?: RequestInit, retries = 3, backoff = 300) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= retries; attempt += 1) {
    try {
      const response = await fetch(input, init);
      if (!response.ok) {
        throw new Error(`HTTP Error: ${response.status} ${response.statusText}`);
      }
      return response;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await delay(backoff * attempt);
      }
    }
  }
  throw lastError;
}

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
  publicKeyPEM: string | null;
  outboxCount: number;
  lastScanStatus: 'SUCCESS' | 'WARNING' | 'CONFLICT' | null;
  lastScanMessage: string | null;
  setNetworkState: (isOffline: boolean) => void;
  fetchPublicKey: () => Promise<void>;
  updateOutboxCount: () => Promise<void>;
  registerScan: (ticketIdOrJwt: string, scannerUserId: string) => Promise<boolean>;
  syncOutbox: () => Promise<void>;
}

export const useScannerStore = create<ScannerState>((set, get) => ({
  isOffline: false,
  publicKeyPEM: null,
  outboxCount: 0,
  lastScanStatus: null,
  lastScanMessage: null,
  setNetworkState: (isOffline) => set({ isOffline }),
  fetchPublicKey: async () => {
    try {
      const res = await fetchWithRetry(`${API_URL}/credentials/public-key`, undefined, 3, 300);
      const data = await res.json();
      if (data.success) {
        set({ publicKeyPEM: data.data.publicKey });
      } else {
        console.warn('Public key fetch returned success:false', data);
      }
    } catch (err) {
      console.error('Failed to retrieve validation keys', err);
    }
  },
  updateOutboxCount: async () => {
    const count = await db.scans.where('syncStatus').equals('PENDING').count();
    set({ outboxCount: count });
  },
  registerScan: async (ticketIdOrJwt, scannerUserId) => {
    const scannedAt = Date.now();
    let ticketId = ticketIdOrJwt;

    // Detect if barcode scanner scanned a full JWT or raw ticketId
    if (ticketIdOrJwt.includes('.')) {
      const parts = ticketIdOrJwt.split('.');
      if (parts.length === 3) {
        try {
          const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
          ticketId = payload.tkt;

          // Perform Cryptographic Asymmetric Validation using Web Crypto
          const pem = get().publicKeyPEM;
          if (pem) {
            // 1. Clean PEM headers and newlines
            const pemHeader = "-----BEGIN PUBLIC KEY-----";
            const pemFooter = "-----END PUBLIC KEY-----";
            const pemContent = pem.replace(pemHeader, "").replace(pemFooter, "").replace(/\s/g, "");
            const binaryDerString = window.atob(pemContent);
            const binaryDer = new Uint8Array(binaryDerString.length);
            for (let i = 0; i < binaryDerString.length; i++) {
              binaryDer[i] = binaryDerString.charCodeAt(i);
            }

            // 2. Import public key via Web Crypto API
            const cryptoKey = await window.crypto.subtle.importKey(
              "spki",
              binaryDer.buffer,
              { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
              false,
              ["verify"]
            );

            // 3. Verify signature
            const encoder = new TextEncoder();
            const messageBuffer = encoder.encode(parts[0] + '.' + parts[1]);
            const sigString = atob(parts[2].replace(/-/g, '+').replace(/_/g, '/'));
            const sigBuffer = new Uint8Array(sigString.length);
            for (let i = 0; i < sigString.length; i++) {
              sigBuffer[i] = sigString.charCodeAt(i);
            }

            const isValid = await window.crypto.subtle.verify(
              "RSASSA-PKCS1-v1_5",
              cryptoKey,
              sigBuffer,
              messageBuffer
            );

            if (!isValid) {
              set({
                lastScanStatus: 'WARNING',
                lastScanMessage: '❌ VALIDATION FAILED: Invalid cryptographic ticket signature!',
              });
              return false;
            }
          }
        } catch {
          set({
            lastScanStatus: 'WARNING',
            lastScanMessage: '❌ VALIDATION ERROR: QR code is corrupted or malformed!',
          });
          return false;
        }
      }
    }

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
      const response = await fetch(`${API_URL}/credentials/scan/batch`, {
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

if (typeof window !== 'undefined') {
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  (window as any).useScannerStore = useScannerStore;
}
