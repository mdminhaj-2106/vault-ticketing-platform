# Vault → Infinito bridge

Vault rehearses Infinito failure modes with different domain names. **Concepts transfer; code is ported, not copied.**

| Vault | Infinito | Quest | Groundwork |
|-------|----------|-------|------------|
| Ticket purchase | Registration engine | Q02, Q03 | k6 `registration-burst.js` |
| Group + invite | Team registration | Q01 | — |
| Razorpay webhook (simulated) | Razorpay live + reconcile | Q04 | Payment DLQ alert |
| `ticket-queue` | `payment-queue`, `qr-queue`, `email-queue` | Q02, Q04 | Bull Board |
| Credential JWT (RSA) | `QR_SIGNING_SECRET` | Q05 | — |
| Offline scanner PWA | Volunteer scanner | Q05 | M3 milestone |
| Event Redis cache | Event ISR invalidation | Q06 | — |
| Admin Socket.io | Admin WS + Redis Pub/Sub | Q07 | Arena pattern |
| `GET /health` + queue depth | Production health check | Ops cockpit | Sprint 01 |
| Phase validate scripts | CI pipeline | `test:all` | GitHub Actions |

## Module port map

```
apps/api/src/auth/       → Infinito AuthModule
apps/api/src/events/     → EventsModule
apps/api/src/groups/     → TeamsModule
apps/api/src/checkout/   → RegistrationModule
apps/api/src/payments/   → PaymentsModule
apps/api/src/queues/     → BullMQ workers (split queues)
apps/api/src/arena/      → MatchesModule / live WS (from Arena project)

apps/web/src/app/checkout/  → Registration flow
apps/web/src/app/scanner/   → Volunteer scanner
apps/web/src/app/dashboard/ → Admin portal
```

## What you should explain in transition week

1. Walk Q02 end-to-end on whiteboard (HTTP → webhook → queue → QR)
2. Draw concurrency shield layers from [code-tours/concurrency-shield.md](./code-tours/concurrency-shield.md)
3. Complete Architecture Contract orally with a partner

## Next projects

- **Arena** — live scores, Redis Pub/Sub, RBAC escalation
- **Groundwork** — CI/CD, Sentry, k6 gates (outputs ship into Infinito repo)
