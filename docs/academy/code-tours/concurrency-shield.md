# Code tour — Concurrency shield

Read in order:

1. **`apps/api/src/checkout/checkout.service.ts`** — entry: capacity check, lock, transaction
2. **`apps/api/src/redis/redis.service.ts`** — atomic DECR / lock helpers
3. **Prisma transaction** — ticket row + tier `soldCount` under lock
4. **Schema** — unique constraints on `Ticket` / group-event pairs

**Experiment:** Q03 — two concurrent checkouts; one 409 or sold out.

Reference: [reference/architecture.md](../../../reference/architecture.md) § Multi-Tier Concurrency Shield
