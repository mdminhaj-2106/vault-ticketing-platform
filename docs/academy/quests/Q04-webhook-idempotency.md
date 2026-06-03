# Q04 — Webhook idempotency (5×)

## Concept

Payment gateways retry webhooks. Signature verified first; `WebhookEvent.id` dedupes; handler returns 200 quickly and queues work. See Architecture Contract Q1, Q8, Q9.

## Try it

1. Complete one checkout
2. Open Bull Board: `https://localhost:3000/dev/queues`
3. Note one `confirm-ticket` job

## Break it

Re-send same webhook payload 5× (e2e test does this)—only **one** queue job, one `CONFIRMED` ticket.

## Inspect it

```sql
SELECT COUNT(*) FROM "WebhookEvent" WHERE id = '<eventId>';
SELECT COUNT(*) FROM "Ticket" WHERE status = 'CONFIRMED';
```

Tour: [webhook-idempotency](../code-tours/webhook-idempotency.md)

Files: `apps/api/src/payments/payments.service.ts`

## Prove it

```bash
npm run academy:quest-04
```

## Infinito

Razorpay production webhook—same pattern, real HMAC secret.
