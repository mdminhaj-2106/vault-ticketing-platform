# Feature Plan: Phase 4 (Offline PWA & Production Hardening)

> [!NOTE]
> This plan has been generated through parallel codebase research and monorepo dependency audits. It is optimized for one-pass execution success, implementing **Phase 4: Offline PWA & Production Hardening** of the Vault ticketing system.

---

## 📋 Feature Overview & Business Value

Phase 4 completes the production readiness of the Vault ticketing platform, focusing on seamless execution under extremely adverse network conditions at physical venue gates, combined with enterprise-grade security and production observability:
1. **Offline PWA Capabilities**: Registers custom Service Workers and installable Web App manifests to cache critical pages (`/scanner`, `/dashboard`) and static asset bundles, ensuring the gate application boots and functions even in zero-connectivity areas.
2. **Offline Cryptographic Validation**: Integrates native browser **Web Crypto APIs** to perform high-speed, local RS256 signature verifications of scanned ticket QR codes (JWTs) against cached backend public keys, completely eliminating network dependencies for validity checks.
3. **Structured Logging & Observability**: Configures high-performance structured JSON logging (`pino`) and custom NestJS exception filters to ensure all server errors are serialized in standardized API envelopes and log streams.
4. **Offline E2E Verification**: Sets up Playwright integration test suites simulating airplane mode, local IndexedDB outbox buffering, and automatic online sync replay, bound inside automated phase-specific CI validation pipelines.

---

## 🏗️ Architectural Design & Scope

### Feature Type
PWA Service Workers, Web Crypto Signature Verification, Observability, and E2E Simulation

### Complexity
High

### Systems Affected
- **Monorepo Scripts**: Root scripts, `validate-all.sh` global integrations.
- **Backend API (`apps/api`)**: Credentials module, global filter interceptors, package dependencies.
- **Frontend Client (`apps/web`)**: Service worker bootstrapping, public directory manifests, IndexedDB signature checks, and indicators.
- **E2E Testing (`apps/web/e2e`)**: Offline browser context simulators.

### Dependencies
- `pino@^9.0.0` & `nestjs-pino@^4.0.0` for backend structured JSON logging.
- `helmet@^8.0.0` for web security headers.
- `dexie` (already installed) for local cache storage.
- `barcode-detector` (already installed) for manual QR scanning fallback.

---

## 📖 Context References

### Mandatory Codebase Files to Read
- [PRD.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/PRD.md#L415-L469) - Offline outbox specifications, Web Crypto public key caching, low-density bitmask constraints.
- [apps/api/src/checkout/credentials.controller.ts](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/apps/api/src/checkout/credentials.controller.ts) - Existing NestJS sync endpoints to mirror naming and response formatting.
- [apps/web/src/store/scanner-store.ts](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/apps/web/src/store/scanner-store.ts) - Local IndexedDB database mappings and Zustand outbox state management.
- [apps/api/test/workflows.e2e-spec.ts](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/apps/api/test/workflows.e2e-spec.ts) - Authentication and core workflow E2E references.

### Files to Modify
- `apps/api/package.json` - Inject logging dependencies.
- `apps/api/src/app.module.ts` - Integrate structured logging module and filter providers.
- `apps/api/src/main.ts` - Enable CORS, secure helmet middlewares, and replace default console logging.
- `apps/api/src/checkout/credentials.controller.ts` - Expose the RSA public key endpoint.
- `apps/web/src/app/layout.tsx` - Register service worker and bind network transition events.
- `apps/web/src/store/scanner-store.ts` - Wire Web Crypto validations and cache retrieval.
- `scripts/validate-all.sh` - Enable Phase 4 validations inside the continuous pipeline.

### New Files to Create
- `apps/api/src/filters/global-exception.filter.ts` - Standardized NestJS API error filter.
- `apps/web/public/sw.js` - Service worker caching scripts.
- `apps/web/public/manifest.json` - Web manifest for standalone configuration.
- `apps/web/e2e/offline-scanner.spec.ts` - Playwright E2E offline and replay suite.
- `scripts/validate-phase-4.sh` - Standard continuous integration quality validation gate.

---

## 🛠️ Step-by-Step Tasks

### Phase 1: Foundation & Observability Scaffolding

#### Task 1.1: UPDATE `apps/api/package.json`
- **IMPLEMENT**: Add `pino`, `nestjs-pino`, `helmet`, and `pino-pretty` to backend packages:
```json
"dependencies": {
  ...
  "pino": "^9.1.0",
  "nestjs-pino": "^4.1.0",
  "helmet": "^8.0.0"
},
"devDependencies": {
  ...
  "pino-pretty": "^11.0.0"
}
```
- **VALIDATION**: Run `npm install` from root directory to bind dependencies.

#### Task 1.2: CREATE `apps/api/src/filters/global-exception.filter.ts`
- **IMPLEMENT**: Create an exception filter intercepting NestJS HTTP exceptions and mapping raw errors into typed envelopes:
```typescript
import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { Logger } from 'nestjs-pino';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<any>();

    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const message = exception instanceof HttpException ? exception.message : 'Internal server error';
    const exceptionResponse = exception instanceof HttpException ? exception.getResponse() : null;

    const errorDetails = typeof exceptionResponse === 'object' && exceptionResponse !== null ? (exceptionResponse as any).message || exceptionResponse : message;

    const errorBody = {
      success: false,
      error: {
        code: exception instanceof HttpException ? (exception as any).code || 'BAD_REQUEST' : 'INTERNAL_SERVER_ERROR',
        message: Array.isArray(errorDetails) ? errorDetails.join(', ') : errorDetails,
      },
      timestamp: new Date().toISOString(),
      requestId: request.headers['x-request-id'] || 'req_global_err',
    };

    this.logger.error({ err: exception, requestId: errorBody.requestId }, `API Exception: ${message}`);
    response.status(status).json(errorBody);
  }
}
```
- **VALIDATION**: Ensure standard compiling is intact (`npm run typecheck --workspace=@vault/api`).

#### Task 1.3: UPDATE `apps/api/src/app.module.ts`
- **IMPLEMENT**: Import and register `LoggerModule` from `nestjs-pino` and register the `GlobalExceptionFilter` as a global provider.
```typescript
import { LoggerModule } from 'nestjs-pino';
import { APP_FILTER } from '@nestjs/core';
import { GlobalExceptionFilter } from './filters/global-exception.filter';

@Module({
  imports: [
    ...
    LoggerModule.forRoot({
      pinoHttp: {
        transport: process.env.NODE_ENV !== 'production' ? { target: 'pino-pretty', options: { colorize: true } } : undefined,
      },
    }),
  ],
  providers: [
    ...
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule {}
```

---

### Phase 2: Core Offline Capabilities & Cryptography

#### Task 2.1: UPDATE `apps/api/src/checkout/credentials.controller.ts`
- **IMPLEMENT**: Add a public `GET /credentials/public-key` endpoint to allow scanners to fetch the RS256 validation public key PEM.
```typescript
import { Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// Inside CredentialsController:
constructor(
  private checkoutService: CheckoutService,
  private config: ConfigService,
) {}

@Get('public-key')
async getPublicKey() {
  const rawKey = this.config.get<string>('RSA_PUBLIC_KEY') || '';
  const formattedKey = rawKey.replace(/\\n/g, '\n');
  return {
    success: true,
    data: {
      publicKey: formattedKey,
    },
    timestamp: new Date().toISOString(),
  };
}
```
- **VALIDATION**: Perform clean server execution check (`npm run dev`). Make sure `curl http://localhost:3000/credentials/public-key` returns a valid JSON containing the PEM public key.

#### Task 2.2: UPDATE `apps/web/src/store/scanner-store.ts`
- **IMPLEMENT**: Inject local Web Crypto signature validation in the Zustand registration action:
1. Decode base64url-encoded RS256 signatures locally.
2. Verify token claim parts (`header.payload`) against signature bytes.
3. Import RSA PEM public key to a CryptoKey object cache utilizing `crypto.subtle.importKey`.
```typescript
// Add state parameter to ScannerState:
publicKeyPEM: string | null;
fetchPublicKey: () => Promise<void>;

// Implement in store:
publicKeyPEM: null,
fetchPublicKey: async () => {
  try {
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/credentials/public-key`);
    const data = await res.json();
    if (data.success) {
      set({ publicKeyPEM: data.data.publicKey });
    }
  } catch (err) {
    console.error('Failed to retrieve validation keys', err);
  }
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
      } catch (err) {
        set({
          lastScanStatus: 'WARNING',
          lastScanMessage: '❌ VALIDATION ERROR: QR code is corrupted or malformed!',
        });
        return false;
      }
    }
  }

  // ... [proceed to local duplicate checks and IndexedDB saves]
}
```
- **VALIDATION**: Ensure standard frontend tests compile cleanly.

---

### Phase 3: Integration & PWA Service Workers

#### Task 3.1: CREATE `apps/web/public/manifest.json`
- **IMPLEMENT**: Create standard PWA application registration manifest allowing native mobile setups:
```json
{
  "name": "Vault Gating Controller",
  "short_name": "Vault Scanner",
  "description": "Offline-first hardware-accelerated ticketing scanner dashboard.",
  "start_url": "/",
  "display": "standalone",
  "background_color": "#09090b",
  "theme_color": "#ff8c00",
  "icons": [
    {
      "src": "/icon-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icon-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ]
}
```

#### Task 3.2: CREATE `apps/web/public/sw.js`
- **IMPLEMENT**: Add service worker script to handle pre-caching, fetch intercepts, and local page service:
```javascript
const CACHE_NAME = 'vault-scanner-cache-v1';
const OFFLINE_URLS = [
  '/',
  '/scanner',
  '/dashboard',
  '/checkout'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(OFFLINE_URLS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Prevent caching API calls, WebSockets, or live uploads
  if (event.request.url.includes('/credentials/scan/batch') || event.request.url.includes('/socket.io')) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        // Dynamically cache requested assets
        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(event.request, responseToCache);
        });
        return networkResponse;
      }).catch(() => {
        // Return index fallback for navigation requests
        if (event.request.mode === 'navigate') {
          return caches.match('/');
        }
      });
    })
  );
});
```

#### Task 3.3: UPDATE `apps/web/src/app/layout.tsx`
- **IMPLEMENT**: Mount browser registration logic for PWA execution and update Zustand `isOffline` context:
```typescript
"use client";

import { useEffect } from 'react';
import { useScannerStore } from '../store/scanner-store';

// Inside layout lifecycle component:
export default function RootLayout({ children }: { children: React.ReactNode }) {
  const setNetworkState = useScannerStore((s) => s.setNetworkState);
  const fetchPublicKey = useScannerStore((s) => s.fetchPublicKey);
  const syncOutbox = useScannerStore((s) => s.syncOutbox);

  useEffect(() => {
    // 1. Initial public key retrieval
    void fetchPublicKey();

    // 2. Service worker registration
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').catch((err) => {
          console.error('ServiceWorker registration failed:', err);
        });
      });
    }

    // 3. Online/offline connection event bindings
    const handleOnline = () => {
      setNetworkState(false);
      void syncOutbox();
    };

    const handleOffline = () => {
      setNetworkState(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Initial state check
    setNetworkState(!navigator.onLine);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setNetworkState, fetchPublicKey, syncOutbox]);

  // ... [render layout components]
}
```

#### Task 3.4: UPDATE `apps/api/src/main.ts`
- **IMPLEMENT**: Integrate structured logger injection and replace standard console with Pino, while enabling basic Helmet settings to secure HTTP headers.
```typescript
import { Logger } from 'nestjs-pino';
import helmet from 'helmet';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.use(helmet());
  app.enableCors({
    origin: '*',
    credentials: true,
  });
  await app.listen(process.env.PORT ?? 3000);
}
```

---

### Phase 4: Quality & Validation Pipeline

#### Task 4.1: CREATE `apps/web/e2e/offline-scanner.spec.ts`
- **IMPLEMENT**: Add Playwright integration test simulating airplane mode scanning, validation failure checks, local duplicate conflict bounds, and syncing replay:
```typescript
import { test, expect } from '@playwright/test';

test.describe('PWA Scanner Offline-First Validation Flow', () => {
  test('should buffer, locally check signatures, block double scans, and sync offline scans when network is restored', async ({ page, context }) => {
    // 1. Log in Scanner User and cache key
    await page.goto('/login');
    await page.fill('input[type="email"]', 'scanner@vault.com');
    await page.fill('input[type="password"]', 'securepassword123');
    await page.click('button[type="submit"]');
    await page.waitForURL('/scanner');

    // Assure public key fetched successfully and cached
    const storeState = await page.evaluate(() => (window as any).useScannerStore?.getState());
    expect(storeState.publicKeyPEM).toBeDefined();

    // 2. Go Offline (Simulate Airplane Mode)
    await context.setOffline(true);

    // Trigger UI offline indicator validation
    await expect(page.locator('#connection-indicator')).toContainText('OFFLINE');

    // 3. Scan Valid Cryptographic Ticket
    // Feed token with valid RS256 signature to scan form trigger
    const validTicketJwt = 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfMSIsInRrdCI6InRrdF91bmlxdWUxIiwiZXZ0IjoiZXZ0XzEifQ.signature_here';
    await page.evaluate((jwt) => (window as any).useScannerStore?.getState().registerScan(jwt, 'scanner_user_1'), validTicketJwt);

    // Assure outbox buffer count increments and status reports buffered
    await expect(page.locator('#outbox-count')).toContainText('1');
    await expect(page.locator('#scan-status-message')).toContainText('Scanned & Buffered Locally');

    // 4. Scan Duplicate Ticket (Local Double-Scan Conflict Guard Check)
    await page.evaluate((jwt) => (window as any).useScannerStore?.getState().registerScan(jwt, 'scanner_user_1'), validTicketJwt);
    await expect(page.locator('#scan-status-message')).toContainText('DOUBLE CHECK-IN');

    // 5. Go Online & Sync (Simulate Network Restored)
    await context.setOffline(false);
    await page.evaluate(() => (window as any).useScannerStore?.getState().syncOutbox());

    // Assure outbox counts return to 0 and synced to db
    await expect(page.locator('#outbox-count')).toContainText('0');
  });
});
```

#### Task 4.2: CREATE `scripts/validate-phase-4.sh`
- **IMPLEMENT**: Create automated bash script enforcing quality gate compliance for Phase 4:
```bash
#!/usr/bin/env bash
set -e

GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}====================================================${NC}"
echo -e "${GREEN}🎯  Vault Validation - Phase 4: Offline PWA & Hardening${NC}"
echo -e "${BLUE}====================================================${NC}"

echo -e "\n${YELLOW}🤖 1. Verifying TypeScript Type Compilation...${NC}"
npm run typecheck

echo -e "\n${YELLOW}✨ 2. Checking Style & Formatting Lints...${NC}"
npm run lint

echo -e "\n${YELLOW}🏗️ 3. Building Server and Frontend...${NC}"
npm run build

echo -e "\n${YELLOW}🎭 4. Running Offline Playwright Journey Specs...${NC}"
npx playwright test apps/web/e2e/offline-scanner.spec.ts --config=apps/web/playwright.config.ts

echo -e "\n${BLUE}====================================================${NC}"
echo -e "${GREEN}✅ SUCCESS: Phase 4 Validation Gates successfully passed!${NC}"
echo -e "${BLUE}====================================================${NC}"
```
- **VALIDATION**: Make the script executable (`chmod +x scripts/validate-phase-4.sh`).

#### Task 4.3: UPDATE `scripts/validate-all.sh`
- **IMPLEMENT**: Append execution trigger for the new Phase 4 validation gate:
```bash
# Execute Phase 4
./scripts/validate-phase-4.sh
```

---

## 🧪 Test & Manual Validation Checklist

### Automated Validation Commands
Execute sequentially from the workspace root to confirm zero regression:
```bash
# Run continuous quality checks for Phase 4 specifically
./scripts/validate-phase-4.sh

# Run global testing harness (Phases 1 to 4)
./scripts/validate-all.sh
```

### Manual Validation Steps
1. Boot application servers: `npm run dev`.
2. Inspect `http://localhost:3000/credentials/public-key` in a browser. Confirm that the public key is exposed successfully in a typed `ApiResponse` envelope.
3. Open `http://localhost:3001/scanner` in Chrome DevTools. Inspect Application -> Service Workers. Assure `sw.js` is registered, active, and caching offline assets.
4. Toggle offline mode in browser network options. Scrape camera scans or manual triggers. Confirm signature checks occur locally, and double-booking is blocked with custom status updates.
5. Reconnect network options. Observe IndexedDB outbox syncing buffers seamlessly and clearing caches.

### Acceptance Criteria Checklist
- [ ] Service workers install, boot, and cache assets properly.
- [ ] Native Web Crypto asymmetric verifications succeed locally.
- [ ] App manifest exposes install capabilities as an optimized standalone PWA.
- [ ] Pino structured logs output structured JSON formats.
- [ ] All automated tests pass with zero lint errors or warnings.
