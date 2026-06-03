# Vault — Setup & Public Staging Guide

> **Learning path:** For day-to-day run, configure, inspect, and quest-based learning, start at **[docs/academy/PLAYBOOK.md](docs/academy/PLAYBOOK.md)** and the in-app **[Academy](https://localhost:3001/academy)** (`/academy`, `/academy/ops`).

This document is the single authoritative reference for getting Vault running end-to-end on a local staging network for **public multi-device testing** — phones, tablets, laptops, and gate scanners on the same Wi-Fi.

---

## Quick Orientation

| Service | Port | Dev Access | Notes |
|---|---|---|---|
| NestJS API | `3000` | `https://localhost:3000` or HTTPS LAN IP | API endpoint |
| Next.js Web | `3001` | **`https://localhost:3001`** or HTTPS LAN IP | Required for camera/scanner features |
| PostgreSQL | `5432` | Docker internal | — |
| Redis | `6379` | Docker internal | — |
| MinIO Console | `9001` | `http://localhost:9001` | — |

> [!IMPORTANT]
> **Camera/Scanner Access**: Browser security policies require a secure context for camera access. Use **`https://localhost:3001`** or **`https://<YOUR_LAN_IP>:3001`** with a trusted certificate.
> 
> - **Single-device development with camera**: Use `https://localhost:3001`
> - **Multi-device testing with camera**: Use `https://<YOUR_LAN_IP>:3001`
> - **Internet testing with camera**: Use an HTTPS tunnel for both web and API, or proxy API traffic through the web origin.
> - Plain `http://192.168.x.x` cannot access the camera.

---

## Prerequisites

Install these before starting:

```bash
# Node.js LTS (22+)
node --version

# Docker Desktop (running)
docker --version

# mkcert for trusted local HTTPS certificates
brew install mkcert

# k6 for load testing (optional)
brew install k6
```

---

## 1. Clone & Install

```bash
git clone <repo-url> vault
cd vault
npm install
```

---

## 2. Find Your LAN IP

Every device on your Wi-Fi needs to reach the **host machine** running the servers. Find your LAN IP:

```bash
# macOS
ipconfig getifaddr en0
# If on Wi-Fi (en0), or Ethernet (en1) — try both if the first returns nothing
```

> [!IMPORTANT]
> Write this IP down. You will use it in **every** step below.
> Example: `192.168.31.137`

---

## 3. Configure Environment

Generate a trusted local certificate that covers both localhost and your LAN IP:

```bash
mkdir -p certs
mkcert -install
mkcert -key-file certs/localhost-key.pem -cert-file certs/localhost.pem localhost 127.0.0.1 ::1 192.168.31.137
```

Replace `192.168.31.137` with your actual LAN IP. The generated PEM files are ignored by Git.

Copy the example environment file and populate it:

```bash
cp .env.example .env
```

Open `.env` and set the following. The values below are production-ready for a **local staging environment**:

```env
# ── Core Services ──────────────────────────────────────────
PORT=3000
HTTPS_KEY_FILE="./certs/localhost-key.pem"
HTTPS_CERT_FILE="./certs/localhost.pem"
DATABASE_URL="postgresql://vault_user:vault_secure_pass@localhost:5432/vault?schema=public"
REDIS_URL="redis://localhost:6379"

# ── Authentication ─────────────────────────────────────────
# Replace with a long random string (min 32 chars)
JWT_SECRET="replace_with_a_secure_long_random_jwt_secret_string"

# ── Payment Gateway ─────────────────────────────────────────
# Must match the simulated signature key in checkout/page.tsx
RAZORPAY_WEBHOOK_SECRET="test_webhook_secret_key"

# ── Cryptographic Keys (see Section 4 below) ────────────────
RSA_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
RSA_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\n...\n-----END PUBLIC KEY-----\n"

# ── CRITICAL: LAN Network Target ────────────────────────────
# Set this to YOUR LAN IP so the web client on all devices
# knows how to reach the HTTPS API. Port MUST be 3000 (the API port).
NEXT_PUBLIC_API_URL="https://192.168.31.137:3000"
```

> [!CAUTION]
> `NEXT_PUBLIC_API_URL` must point to the **HTTPS API on port 3000**, NOT `3001` (the Next.js web client).
> A common mistake is setting this to `:3001` — that will make every API call fail silently.>
> In this monorepo, the frontend lives under `apps/web`, so local client-side env vars are loaded from `apps/web/.env.local`.
> Create that file with `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_RAZORPAY_WEBHOOK_SECRET` if the app still falls back to `localhost`.
---

## 4. Generate RSA Cryptographic Keypair

Vault uses RS256 asymmetric signing for offline-verifiable QR ticket credentials. Generate a fresh keypair for your staging environment:

```bash
# Step 1: Generate 2048-bit RSA private key
openssl genrsa -out private.pem 2048

# Step 2: Extract the matching public key
openssl rsa -in private.pem -pubout -out public.pem

# Step 3: Format for .env single-line copy-paste
echo "RSA_PRIVATE_KEY=\"$(awk '{printf "%s\\n", $0}' private.pem)\""
echo "RSA_PUBLIC_KEY=\"$(awk '{printf "%s\\n", $0}' public.pem)\""
```

Copy the output of the last two `echo` commands directly into your `.env` file, replacing the placeholder values.

```bash
# Cleanup (do not commit PEM files)
rm private.pem public.pem
```

> [!WARNING]
> Never commit `private.pem`, `public.pem`, or a `.env` file containing real keys to Git.
> Both PEM files are already listed in `.gitignore`.

---

## 5. Start Infrastructure (Docker)

Start PostgreSQL, Redis, and MinIO with a single command:

```bash
docker compose up -d
```

Verify all three containers are running:

```bash
docker compose ps
```

Expected output — all three containers should show `running`:

```
NAME             STATUS
vault_postgres   running
vault_redis      running
vault_minio      running
```

---

## 6. Database Setup (Migrations + Seed)

Run migrations to create the schema, then seed test data:

```bash
# Push schema and run all pending migrations
npx prisma migrate dev --schema=apps/api/prisma/schema.prisma

# Seed the database with test organization, events, tiers, and users
npx prisma db seed --schema=apps/api/prisma/schema.prisma
```

> [!NOTE]
> If you reset the database and re-seed, also flush Redis to prevent stale capacity keys:
> ```bash
> docker exec vault_redis redis-cli FLUSHALL
> ```

---

## 7. Start the Monorepo Dev Servers

```bash
npm run dev:https
```

This starts **both** servers in parallel via Turborepo:
- **NestJS API** → `https://0.0.0.0:3000`
- **Next.js Web** → `https://0.0.0.0:3001`

Confirm both are live:

```bash
curl --cacert certs/localhost.pem -s https://localhost:3000/health
curl --cacert certs/localhost.pem -s -o /dev/null -w "%{http_code}" https://localhost:3001
```

Use `npm run dev` only for non-camera HTTP debugging.

---

## 8. macOS Firewall — Allow LAN Access

By default, macOS blocks incoming connections on ports `3000` and `3001` from LAN devices. Allow them:

1. Open **System Settings** → **Network** → **Firewall**
2. Click **Options...**
3. Either turn off the firewall temporarily, **or** add `node` to the allowed list:

```bash
# Allow node through the firewall (run once)
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --add $(which node)
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --unblockapp $(which node)
```

Alternatively, test firewall status:
```bash
sudo /usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate
```

---

## 9. Seeded Test Accounts

During database seeding, three standard accounts are created. All share the same master testing password:

**Master Password**: `securepassword123`

| Email | Name | Role | Primary Page |
|---|---|---|---|
| `admin@vault.com` | Vault Admin | `ADMIN` | `/dashboard` — Live Arena Tracker |
| `scanner@vault.com` | Vault Scanner | `SCANNER` | `/scanner` — Gate PWA |
| `buyer@vault.com` | Vault Buyer | `BUYER` | `/checkout` — Ticket Purchase |

### Logging In

Navigate to `https://<YOUR_LAN_IP>:3001/auth/login` on any device and use the credentials above.

---

## 10. Complete Page & Flow Reference

All routes are now reachable from the sidebar navigation. Use this as a **testing checklist**:

| Route | Flow | Access |
|---|---|---|
| `/` | Home — tech stack overview, quick-access cards | Public |
| `/auth/register` | Register new account → `POST /auth/register` | Public |
| `/auth/login` | Sign in → `POST /auth/login` → session persisted | Public |
| `/events` | Browse events with category/open filters → `GET /events` | Public |
| `/events/:slug` | Event detail, tier selection, group CTAs → `GET /events/:slug` | Public |
| `/checkout` | Reserve tickets → `POST /tickets/checkout` + simulated webhook | Public (stub auth) |
| `/groups/create` | Create group, get invite token → `POST /groups/create` | Authenticated |
| `/groups/join` | Join group via token → `POST /groups/join` | Authenticated |
| `/dashboard` | Real-time Socket.io live stats | Admin |
| `/scanner` | Offline PWA camera QR scanner | Scanner |

---

## 11. Multi-Device Network Testing

With `NEXT_PUBLIC_API_URL` set to your HTTPS LAN API in `.env` and both HTTPS dev servers running:

### Phones & Tablets
Open Chrome or Safari on any device on the same Wi-Fi:
```
https://192.168.31.137:3001
```

> [!WARNING]
> **SSL Certificate Error / ServiceWorker Blocked**:
> If you see `An SSL certificate error occurred when fetching the script` or if the PWA ServiceWorker fails to register on your testing device, it is because the device does not trust the `mkcert` Certificate Authority.
>
> **How to resolve**:
> 1. **Option A (Tunnels - Easiest)**: Run a Cloudflare Tunnel (see below) to test with a real, globally-trusted SSL certificate.
> 2. **Option B (Trust CA)**: Copy the root CA file `rootCA.pem` from the host machine (run `mkcert -CAROOT` to find the directory) to the mobile device. Install it and **enable full trust** (on iOS, go to Settings -> General -> About -> Certificate Trust Settings and enable the toggle for your root CA).
> 3. **Option C (Chrome Flags)**: On Chrome (desktop or Android), navigate to `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, add `https://192.168.31.137:3001,https://192.168.31.137:3000`, enable the flag, and relaunch.

### Recommended Testing Scenarios

| Scenario | Steps |
|---|---|
| **Buyer Flow** | Open `/auth/register` → register → `/events` → pick event → `/checkout` → book ticket |
| **Group Registration** | Login → `/events/:slug` → Create Group → copy invite token → second device joins via `/groups/join` |
| **Scanner Flow** | Login as `scanner@vault.com` → `/scanner` → scan a QR credential over HTTPS → verify GRANTED/DENIED |
| **Offline Scanner** | Open `/scanner` over HTTPS → enable airplane mode → scan a ticket → re-enable Wi-Fi → confirm outbox syncs |
| **Admin Dashboard** | Login as `admin@vault.com` → `/dashboard` → run checkout flow on another device → watch live feed update |

### Internet HTTPS Testing

For public testing outside your Wi-Fi, expose both services through HTTPS tunnels:

```bash
# Terminal 1: run Vault locally with HTTPS
npm run dev:https

# Terminal 2: expose the web app
cloudflared tunnel --url https://localhost:3001

# Terminal 3: expose the API
cloudflared tunnel --url https://localhost:3000
```

Then set `NEXT_PUBLIC_API_URL` in `apps/web/.env.local` to the API tunnel URL and restart `npm run dev:https`. Do not serve the web app over HTTPS while calling an `http://` API URL; browsers block that as mixed content.

---

## 12. Simulated Razorpay Payment Flow

No real money. No Razorpay account needed. The checkout page automatically emulates the payment gateway:

1. Submit booking at `/checkout`
2. API reserves capacity (`PENDING` state) and returns `gatewayOrderId`
3. After `1200ms`, the frontend fires a simulated `POST /payments/razorpay-webhook` with the captured event payload
4. Backend validates the `RAZORPAY_WEBHOOK_SECRET` HMAC signature, deduplicates via the `WebhookEvent` idempotency table, and enqueues a `confirm-ticket` BullMQ job
5. Worker confirms ticket, signs the RS256 QR credential, and emits `ticket.confirmed` via Socket.io to the Dashboard

---

## 13. HMR (Hot Module Reload) on LAN

When accessing the web client from another device via `https://192.168.31.137:3001`, Next.js HMR is already configured to allow this.

The `allowedDevOrigins` config in [`next.config.ts`](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/apps/web/next.config.ts) whitelists the `192.168.31.0/24` subnet. If your LAN subnet is different (e.g. `192.168.1.x`), update it:

```ts
// apps/web/next.config.ts
const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "192.168.1.100",    // your specific LAN IP
    "192.168.1.0/24",   // or the whole subnet
  ],
};
```

---

## 14. Playwright E2E Tests

```bash
# Run all E2E browser tests (requires dev server running)
npx playwright test --config=apps/web/playwright.config.ts

# Open the visual HTML report after tests run
npx playwright show-report apps/web/playwright-report
```

Tests run on Desktop Chrome. The config at `apps/web/playwright.config.ts` auto-starts the dev server if not already running.

---

## 15. Load & Concurrency Testing (k6)

Simulate high-concurrency ticket purchase spikes to verify the multi-tier concurrency shield:

```bash
# Install k6
brew install k6

# Run checkout burst (200 concurrent virtual users)
API_URL="https://192.168.31.137:3000" k6 run tests/load/registration-burst.js

# Run WebSocket concurrency test
WS_URL="wss://192.168.31.137:3000" k6 run tests/load/socket-mock-client.js
```

**Expected results:**
- Zero oversold tickets despite concurrent requests
- All capacity overflows return `400 Sold Out`
- BullMQ processes exactly one `confirm-ticket` job per order

---

## 16. Troubleshooting

| Symptom | Likely Cause | Fix |
|---|---|---|
| API calls fail on mobile devices | `NEXT_PUBLIC_API_URL` wrong or mixed-content blocked | Set to `https://<LAN_IP>:3000` in `.env` and `apps/web/.env.local`, restart web dev server |
| HMR WebSocket errors in browser console | `allowedDevOrigins` not matching | Update `next.config.ts` with your subnet, restart |
| `relation "User" does not exist` | Migrations not run | `npx prisma migrate dev --schema=apps/api/prisma/schema.prisma` |
| Redis capacity keys stale after re-seed | Redis not flushed | `docker exec vault_redis redis-cli FLUSHALL` |
| Scanner shows wrong QR verification | RSA keys mismatch | Regenerate keypair (Section 4) and restart API |
| Docker containers not starting | Docker Desktop not running | Open Docker Desktop, wait for engine to start |
| `EADDRINUSE: port 3000 or 3001` | Server already running | `pkill -f "next dev" && pkill -f "nest start"` |
| Camera not working on scanner page | Browser camera APIs require a secure context | Use `https://localhost:3001` on the host machine or `https://<LAN_IP>:3001` from phones/tablets with a trusted mkcert certificate |
| ServiceWorker / SSL error on registration | The testing device does not trust your local `mkcert` Root CA | On mobile: transfer and install the `rootCA.pem` file from your `mkcert -CAROOT` folder and enable full trust, OR expose the app via Cloudflare Tunnel. On Mac: run `brew install mkcert && mkcert -install` and regenerate the certs. |
