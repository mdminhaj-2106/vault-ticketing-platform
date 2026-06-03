# Senior track

For engineers who can scaffold Nest modules. Focus: **mentoring**, **Infinito porting**, and **operational readiness**.

## Week 1 — Validate the reference

- [ ] Run `npm run test:all` and k6 `tests/load/registration-burst.js`
- [ ] Walk [concurrency shield code tour](../code-tours/concurrency-shield.md) with a junior
- [ ] Replay API contract style session using [reference/api.md](../../reference/api.md)

## Week 2 — Teach & harden

- [ ] Review junior PRs with `[MUST]` / `[SHOULD]` / `[LEARN]` comments
- [ ] Ensure juniors complete Q04 (webhook) and Q05 (QR) with Ops cockpit
- [ ] Draft one ADR in `docs/decisions/` (e.g. why separate RSA key for QR)

## Infinito porting checklist

| Vault | Infinito target |
|-------|-----------------|
| `apps/api/src/auth/` | `AuthModule` |
| `apps/api/src/groups/` | `TeamsModule` |
| `apps/api/src/checkout/` | `RegistrationModule` |
| `apps/api/src/payments/` | `PaymentsModule` + Razorpay live |
| `apps/api/src/queues/` | `payment-queue`, `qr-queue`, `email-queue` |
| `apps/api/src/arena/` | Live score WS (Arena project pattern) |
| `apps/web/src/app/checkout/` | Registration flow UI |
| `apps/web/src/app/scanner/` | Volunteer scanner |

See full mapping: [infinito-bridge.md](../infinito-bridge.md).

## Groundwork preview (Project 03)

Vault Academy ops mirror Infinito Sprint 01 deliverables:

- `GET /health` with queue depths → production health check
- Bull Board → payment DLQ alerting
- k6 scripts in `tests/load/` → registration-burst gate
- PLAYBOOK runbook sections → `docs/runbook.md` in Infinito

## Regression demos for the team

```bash
# Introduce type error → CI should fail (when CI wired)
# Webhook 5× → exactly one queue job
npm run academy:quest-04

# 500 VU burst (when infra ready)
API_URL="https://localhost:3000" k6 run tests/load/registration-burst.js
```
