# Junior track — 10 days

Assumes you can run TypeScript but have not shipped NestJS + Prisma + BullMQ in production. Pair with a senior for Quest Q04–Q05.

## Day 1–2 — Environment

- [ ] Complete [PLAYBOOK](../PLAYBOOK.md) quick start
- [ ] Log in as all three seed users; visit every sidebar route
- [ ] Open [/academy/ops](https://localhost:3001/academy/ops) — confirm DB + Redis green
- [ ] **Standup:** explain monorepo layout (`apps/api`, `apps/web`, `packages/types`)

## Day 3–4 — Identity & teams

- [ ] [Q01: Auth and groups](../quests/Q01-auth-and-groups.md)
- [ ] [Q02: Purchase to QR](../quests/Q02-purchase-to-qr.md) (UI only first; read code tour after)
- [ ] Run `npm run academy:quest-01`

## Day 5–6 — Payments & concurrency

- [ ] [Q03: Double purchase](../quests/Q03-double-purchase.md)
- [ ] [Q04: Webhook idempotency](../quests/Q04-webhook-idempotency.md) — watch Bull Board during checkout
- [ ] Run `npm run academy:quest-03` and `academy:quest-04`

## Day 7–8 — QR & scanner

- [ ] [Q05: QR scan](../quests/Q05-qr-scan.md) — test offline on phone (SETUP HTTPS)
- [ ] [Q06: Event cache](../quests/Q06-event-cache.md)

## Day 9–10 — Live ops & contract

- [ ] [Q07: Admin WebSocket](../quests/Q07-admin-websocket.md)
- [ ] [Q08: Architecture review](../quests/Q08-architecture-review.md)
- [ ] Self-check all 10 [Architecture Contract](../architecture-contract.md) questions without docs

## Glossary

| Term | Plain English |
|------|----------------|
| Idempotent | Same webhook twice → same end state, not double charge |
| `$transaction` | All DB steps succeed together or roll back |
| BullMQ | Background job queue—emails/QR don't block HTTP |
| ISR | Next.js revalidates static pages on a timer |
| RS256 QR | Ticket signed with RSA key, verifiable offline |

## Expected errors (don't panic)

| Error | Usually means |
|-------|----------------|
| `400 Sold Out` | Redis/DB capacity shield worked |
| `409 Conflict` | Duplicate ticket for same group/event |
| `401 Invalid Signature` | Tampered QR or wrong RSA key |
| `P2002` on webhook | Idempotency—duplicate event id |
