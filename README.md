# Vault

Multi-tenant event ticketing platform — **Infinito Engineering Academy Phase 1** golden reference (registration, payments, QR identity, live admin ops).

## Quick start

```bash
docker compose up -d
npx prisma migrate dev --schema=apps/api/prisma/schema.prisma
npx prisma db seed --schema=apps/api/prisma/schema.prisma
npm run dev:https
```

- **App:** https://localhost:3001  
- **Academy (learn + ops):** https://localhost:3001/academy  
- **API health:** https://localhost:3000/health  

See [SETUP.md](./SETUP.md) for LAN/multi-device testing and [docs/academy/PLAYBOOK.md](./docs/academy/PLAYBOOK.md) for the full learning playbook.

## Academy

| Resource | Description |
|----------|-------------|
| [docs/academy/](./docs/academy/) | Quests, tracks, code tours, Infinito bridge |
| `/academy` | In-app quest board |
| `/academy/ops` | Dev ops cockpit (DB, Redis, BullMQ) |
| `npm run inspect:*` | CLI inspect helpers |

## Validate

```bash
npm run test:all
npm run academy:quest-01   # per-quest API e2e slices
```

## Monorepo

- `apps/api` — NestJS, Prisma, BullMQ, Socket.io  
- `apps/web` — Next.js App Router  
- `packages/types` — shared API contracts  
