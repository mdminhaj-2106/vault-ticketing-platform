"use client";

import { create } from 'zustand';
import Dexie, { type Table } from 'dexie';
import { useAuthStore } from './auth-store';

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

export interface ScanProfile {
  ticketId: string;
  referenceCode: string;
  status: string;
  attendee: { name: string; email: string };
  event: { name: string; venue: string; date: string };
  tier: { name: string; price: number };
  group: { name: string } | null;
  scanCount: number;
  lastScannedAt: string | null;
}

interface ScannerState {
  isOffline: boolean;
  publicKeyPEM: string | null;
  outboxCount: number;
  lastScanStatus: 'SUCCESS' | 'WARNING' | 'CONFLICT' | 'ERROR' | null;
  lastScanMessage: string | null;
  lastScanResult: ScanProfile | null;
  scanProfileFailed: boolean;
  setNetworkState: (isOffline: boolean) => void;
  fetchPublicKey: () => Promise<void>;
  updateOutboxCount: () => Promise<void>;
  registerScan: (ticketIdOrJwt: string, scannerUserId: string) => Promise<boolean>;
  syncOutbox: () => Promise<void>;
  clearScanResult: () => void;
}

export const useScannerStore = create<ScannerState>((set, get) => ({
  isOffline: false,
  publicKeyPEM: null,
  outboxCount: 0,
  lastScanStatus: null,
  lastScanMessage: null,
  lastScanResult: null,
  scanProfileFailed: false,
  clearScanResult: () => set({ lastScanStatus: null, lastScanMessage: null, lastScanResult: null, scanProfileFailed: false }),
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
    const count = await db.scans.count();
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
          let payloadBase64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
          while (payloadBase64.length % 4) {
            payloadBase64 += '=';
          }
          const payload = JSON.parse(atob(payloadBase64));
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
            let sigBase64 = parts[2].replace(/-/g, '+').replace(/_/g, '/');
            while (sigBase64.length % 4) {
              sigBase64 += '=';
            }
            const sigString = atob(sigBase64);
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

    // Immediately fetch participant profile for the scan card
    const token = useAuthStore.getState().accessToken;
    set({
      lastScanStatus: 'SUCCESS',
      lastScanMessage: `✅ Scanned successfully`,
      lastScanResult: null,
      scanProfileFailed: false,
    });

    if (token) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000); // 6s hard timeout
      try {
        const profileRes = await fetch(`${API_URL}/credentials/scan/${ticketId}`, {
          headers: { 'Authorization': `Bearer ${token}` },
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (profileRes.ok) {
          const profileJson = await profileRes.json() as { success: boolean; data: ScanProfile };
          if (profileJson.success) {
            set({ lastScanResult: profileJson.data });
          } else {
            set({ scanProfileFailed: true });
          }
        } else {
          set({ scanProfileFailed: true });
        }
      } catch (err) {
        clearTimeout(timeout);
        console.warn('Could not fetch scan profile:', err);
        set({ scanProfileFailed: true });
      }
    } else {
      set({ scanProfileFailed: true });
    }

    if (!get().isOffline) {
      void get().syncOutbox();
    }
    return true;
  },
  syncOutbox: async () => {
    const pendingScans = await db.scans
      .where('syncStatus')
      .anyOf(['PENDING', 'FAILED'])
      .toArray();
    if (pendingScans.length === 0) return;

    const scanIds = pendingScans
      .map((s) => s.id)
      .filter((id): id is number => id !== undefined);

    // Transition state
    await db.scans.where('id').anyOf(scanIds).modify({ syncStatus: 'SYNCING' });

    try {
      const token = useAuthStore.getState().accessToken;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(`${API_URL}/credentials/scan/batch`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          scans: pendingScans.map((s) => ({
            ticketId: s.ticketId,
            scannedAt: s.scannedAt,
            scannerUserId: s.scannerUserId,
          })),
        }),
      });

      const res = await response.json();
      if (res.success && res.data) {
        const successTicketIds = res.data.successIds || [];
        const failedTicketIds = res.data.failedIds || [];

        // Delete successfully synced records
        if (successTicketIds.length > 0) {
          await db.scans.where('ticketId').anyOf(successTicketIds).delete();
        }

        // Mark failed ones as FAILED so they can be retried
        if (failedTicketIds.length > 0) {
          await db.scans.where('ticketId').anyOf(failedTicketIds).modify({ syncStatus: 'FAILED' });
        }

        // If any remaining scans in this batch were transitioned to SYNCING but not returned in either list, revert them to FAILED
        const handledIds = new Set([...successTicketIds, ...failedTicketIds]);
        const unhandledScans = pendingScans.filter((s) => !handledIds.has(s.ticketId));
        if (unhandledScans.length > 0) {
          const unhandledDbIds = unhandledScans
            .map((s) => s.id)
            .filter((id): id is number => id !== undefined);
          await db.scans.where('id').anyOf(unhandledDbIds).modify({ syncStatus: 'FAILED' });
        }
      } else {
        await db.scans.where('id').anyOf(scanIds).modify({ syncStatus: 'FAILED' });
      }
    } catch (err) {
      console.error('Failed to sync scans:', err);
      await db.scans.where('id').anyOf(scanIds).modify({ syncStatus: 'FAILED' });
    } finally {
      await get().updateOutboxCount();
    }
  },
}));

if (typeof window !== 'undefined') {
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  (window as any).useScannerStore = useScannerStore;
}
