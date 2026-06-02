/* eslint-disable @typescript-eslint/no-explicit-any */
import { test, expect } from '@playwright/test';
import * as crypto from 'crypto';

import * as fs from 'fs';
import * as path from 'path';

// Parse .env dynamically to get keys with correct formatting
const envPath = path.resolve(__dirname, '../../../.env');
const envContent = fs.readFileSync(envPath, 'utf8');

const rsaPrivateKeyLine = envContent.split('\n').find(line => line.trim().startsWith('RSA_PRIVATE_KEY='));
const rsaPublicKeyLine = envContent.split('\n').find(line => line.trim().startsWith('RSA_PUBLIC_KEY='));

const extractKey = (line: string | undefined): string => {
  if (!line) return '';
  const match = line.match(/="([^"]+)"/);
  return match ? match[1].replace(/\\n/g, '\n') : '';
};

const privateKey = extractKey(rsaPrivateKeyLine);
const publicKey = extractKey(rsaPublicKeyLine);

test.describe('PWA Scanner Offline-First Validation Flow', () => {
  test('should buffer, locally check signatures, block double scans, and sync offline scans when network is restored', async ({ page, context }) => {
    // 1. Intercept network endpoints to provide mock public key and accept batches
    await page.route('**/credentials/public-key', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { publicKey },
          timestamp: new Date().toISOString()
        })
      });
    });

    await page.route('**/credentials/scan/batch', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            successIds: ['tkt_unique1'],
            failedIds: [],
            conflicts: [],
          },
          timestamp: new Date().toISOString()
        })
      });
    });

    // 2. Go to /scanner page (which runs client bootloader & fetches mock public key)
    await page.goto('/scanner');

    // Wait a brief moment to let state initialize and key load
    await page.waitForFunction(() => (window as any).useScannerStore?.getState().publicKeyPEM !== null);

    // Verify public key is loaded in Zustand state
    const storeState = await page.evaluate(() => (window as any).useScannerStore?.getState());
    expect(storeState.publicKeyPEM).toBe(publicKey);

    // 3. Simulate Airplane Mode (Go Offline)
    await context.setOffline(true);

    // Assert UI Offline indicator works
    await expect(page.locator('#connection-indicator')).toContainText('OFFLINE');

    // 4. Generate a valid cryptographic RS256 token in the test runner
    const header = { alg: 'RS256', typ: 'JWT' };
    const payload = { sub: 'usr_1', tkt: 'tkt_unique1', evt: 'evt_1' };

    const base64UrlEncode = (obj: any) => {
      return Buffer.from(JSON.stringify(obj))
        .toString('base64')
        .replace(/=/g, '')
        .replace(/\+/g, '-')
        .replace(/\//g, '_');
    };

    const tokenHeader = base64UrlEncode(header);
    const tokenPayload = base64UrlEncode(payload);

    const signer = crypto.createSign('RSA-SHA256');
    signer.update(tokenHeader + '.' + tokenPayload);
    const signature = signer.sign(privateKey, 'base64')
      .replace(/=/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

    const validTicketJwt = `${tokenHeader}.${tokenPayload}.${signature}`;

    // 5. Scan the valid ticket locally
    const success = await page.evaluate(async (jwt) => {
      return await (window as any).useScannerStore?.getState().registerScan(jwt, 'scanner_user_1');
    }, validTicketJwt);

    expect(success).toBe(true);

    // Assert outbox queue count is incremented to 1
    await expect(page.locator('#outbox-count')).toContainText('1');

    // Assert scan status message is populated with success state
    await expect(page.locator('#scan-status-message')).toContainText('Scanned & Buffered Locally');

    // 6. Attempt a duplicate scan to verify double check-in guard works offline
    const rescanResult = await page.evaluate(async (jwt) => {
      return await (window as any).useScannerStore?.getState().registerScan(jwt, 'scanner_user_1');
    }, validTicketJwt);

    expect(rescanResult).toBe(false);

    // Assert duplicate indicator message
    await expect(page.locator('#scan-status-message')).toContainText('DOUBLE CHECK-IN');

    // 7. Go Online (Simulate network restored)
    await context.setOffline(false);
    await expect(page.locator('#connection-indicator')).toContainText('ONLINE');

    // Trigger sync
    await page.evaluate(async () => {
      await (window as any).useScannerStore?.getState().syncOutbox();
    });

    // Assert outbox queue count has cleared to 0
    await expect(page.locator('#outbox-count')).toContainText('0');
  });
});
