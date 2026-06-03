# Vault Academy

Vault is the **Infinito Engineering Academy Phase 1** golden reference: registration, payments, QR identity, and live ops—rehearsed before you build Infinito for real.

## Start here

| I am… | Go to |
|-------|--------|
| New to the stack | [PLAYBOOK.md](./PLAYBOOK.md) → [Junior track](./tracks/junior.md) |
| Comfortable with Nest/Next | [Senior track](./tracks/senior.md) |
| Ready to explore the app | [Quest board in the app](/academy) (`https://localhost:3001/academy`) |
| Debugging queues/DB/Redis | [PLAYBOOK § Inspect](./PLAYBOOK.md#inspect-the-running-system) + [/academy/ops](/academy/ops) |

## Quest map (8 scenarios)

| Quest | Topic | Infinito equivalent |
|-------|--------|---------------------|
| [Q01](./quests/Q01-auth-and-groups.md) | Auth + groups + invite | Team registration |
| [Q02](./quests/Q02-purchase-to-qr.md) | Purchase → webhook → QR | Registration + payment + QR |
| [Q03](./quests/Q03-double-purchase.md) | Anti-double-sell | Duplicate registration prevention |
| [Q04](./quests/Q04-webhook-idempotency.md) | 5× webhook idempotency | Razorpay webhook idempotency |
| [Q05](./quests/Q05-qr-scan.md) | Scan valid / tampered QR | Volunteer scanner |
| [Q06](./quests/Q06-event-cache.md) | Event toggle + Redis cache | Event list ISR invalidation |
| [Q07](./quests/Q07-admin-websocket.md) | Admin live stats WS | Admin registration dashboard |
| [Q08](./quests/Q08-architecture-review.md) | Architecture Contract | Oral quiz before Infinito |

## Deep dives

- [Architecture Contract (10 questions)](./architecture-contract.md)
- [Vault → Infinito bridge](./infinito-bridge.md)
- [Code tours](./code-tours/) — step through real files
- [Reference specs](../../reference/) — API, DB, architecture, testing

## Prove your learning

```bash
npm run academy:quest-01   # runs matching API e2e slice
npm run test:all           # full phase validation
```

No XP tracking—completion means you can **explain why** the system behaves the way it does.
