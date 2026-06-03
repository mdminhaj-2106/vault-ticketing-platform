# Code tour — Webhook idempotency

1. **`apps/api/src/payments/payments.controller.ts`** — raw body + `X-Razorpay-Signature` header
2. **`payments.service.ts` → `verifySignature`** — HMAC before any DB write
3. **`processWebhook` → `webhookEvent.create`** — unique `eventId`; catch P2002 → return success (duplicate)
4. **`ticketQueue.add('confirm-ticket')`** — async confirmation
5. **`apps/api/src/queues/processors/ticket.processor.ts`** — worker updates ticket + transaction

**Experiment:** Run `npm run academy:quest-04` and set Bull Board open.
