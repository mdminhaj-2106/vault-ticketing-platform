# Vault Academy — Playbook

Unified guide to **run**, **configure**, **play with**, and **inspect** Vault. For LAN/multi-device setup details, see also [SETUP.md](../../SETUP.md).

---

## Quick start (Day 1)

```bash
# 1. Infrastructure
docker compose up -d

# 2. Env + certs (see SETUP.md §3–4)
cp .env.example .env   # if present; otherwise copy from SETUP.md
npx prisma migrate dev --schema=apps/api/prisma/schema.prisma
npx prisma db seed --schema=apps/api/prisma/schema.prisma

# 3. Dev servers (HTTPS — required for scanner camera)
npm run dev:https
```

| Service | URL |
|---------|-----|
| Web | `https://localhost:3001` |
| API | `https://localhost:3000` |
| Academy | `https://localhost:3001/academy` |
| Ops cockpit | `https://localhost:3001/academy/ops` |
| Health | `https://localhost:3000/health` |
| Bull Board | `https://localhost:3000/dev/queues` |
| MinIO console | `http://localhost:9001` |
| Adminer (optional) | `http://localhost:8080` — `docker compose --profile monitoring up -d` |

### Seed accounts

Password for all: **`securepassword123`**

| Email | Role | Try |
|-------|------|-----|
| `admin@vault.com` | ADMIN | `/dashboard` |
| `scanner@vault.com` | SCANNER | `/scanner` |
| `buyer@vault.com` | BUYER | `/checkout` |

---

## Configure the stack

### Required environment variables

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | PostgreSQL connection |
| `REDIS_URL` | Cache, locks, BullMQ |
| `JWT_SECRET` | Auth tokens (min 32 chars) |
| `RAZORPAY_WEBHOOK_SECRET` | HMAC webhook verification (`test_webhook_secret_key` in dev) |
| `RSA_PRIVATE_KEY` / `RSA_PUBLIC_KEY` | QR credential signing (RS256) — **not** the same as JWT |
| `NEXT_PUBLIC_API_URL` | Web → API (`https://<host>:3000`) in `apps/web/.env.local` |

### Enable dev ops endpoints

```env
# .env — optional; also enabled when NODE_ENV !== production
DEV_OPS_ENABLED=true
```

---

## Play with the app

Use the sidebar or Academy quest **Try it** sections. Recommended order:

1. `/auth/login` as `buyer@vault.com`
2. `/events` → event detail → `/checkout` (simulated payment fires ~1.2s after book)
3. `/groups/create` + `/groups/join` on a second browser/profile
4. `/dashboard` as admin on another tab—watch live feed on purchase
5. `/scanner` as scanner—scan QR (HTTPS required; offline mode in airplane mode)

---

## Inspect the running system

### Ops cockpit (browser)

Open **`/academy/ops`** — polls `/health` and `/dev/metrics` every 5s.

### CLI helpers

```bash
./scripts/inspect/inspect-health.sh
./scripts/inspect/inspect-db.sh
./scripts/inspect/inspect-redis.sh
./scripts/inspect/inspect-queues.sh
```

### PostgreSQL

```bash
# Via docker
docker exec -it vault_postgres psql -U vault_user -d vault

# Useful queries (quest debugging)
SELECT status, COUNT(*) FROM "Ticket" GROUP BY status;
SELECT id, "webhookVerified", status FROM "Transaction" LIMIT 10;
SELECT id, status FROM "WebhookEvent" ORDER BY "createdAt" DESC LIMIT 5;
```

Adminer (monitoring profile): `http://localhost:8080` — System: PostgreSQL, Server: `postgres`, User: `vault_user`, Password: `vault_secure_pass`, Database: `vault`.

### Redis

```bash
docker exec vault_redis redis-cli KEYS 'event:*'
docker exec vault_redis redis-cli GET 'event:capacity:<tierId>'
docker exec vault_redis redis-cli INFO stats
```

### BullMQ

- **Bull Board**: `https://localhost:3000/dev/queues`
- Watch job `confirm-ticket` after checkout webhook

### Logs (Pino)

API logs include `requestId` when sent as `X-Request-ID`. Filter terminal output or correlate with API error envelope `requestId`.

### Prisma Studio

```bash
npx prisma studio --schema=apps/api/prisma/schema.prisma
```

### Frontend state

- **TanStack Query**: add `<ReactQueryDevtools />` temporarily in dev (see `@tanstack/react-query-devtools` in web package)—documented for cache inspection during Quest Q06.
- **Zustand**: React DevTools + stores in `apps/web/src/store/`.

---

## Run tests

```bash
# API e2e (uses vault_test DB)
npm run test:e2e --workspace=@vault/api

# Per-quest wrappers
npm run academy:quest-01

# All phases
npm run test:all

# Playwright (browser)
npx playwright test --config=apps/web/playwright.config.ts

# Load (k6)
API_URL="https://localhost:3000" k6 run tests/load/registration-burst.js
```

---

## Troubleshooting

See [SETUP.md §16](../../SETUP.md). After re-seed: `docker exec vault_redis redis-cli FLUSHALL`.

---

## Standup template (3 bullets)

After each quest:

1. **What I built / tried:**
2. **What broke and why:**
3. **What I'd do differently on Infinito:**
