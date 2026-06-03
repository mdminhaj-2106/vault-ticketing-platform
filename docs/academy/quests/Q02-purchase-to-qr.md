# Q02 — Purchase → webhook → QR

## Concept

Full registration pipeline: reserve capacity → payment webhook → async confirm → signed QR credential. Infinito's Sprint 03 critical path.

## Try it

1. `/checkout` — book 1+ tickets for Infinito Sports Fest 2026
2. Wait ~1.2s for simulated Razorpay webhook
3. Open `/academy/ops` — watch `ticket-queue` job count
4. After confirm: credential exists; admin `/dashboard` shows live update

## Break it

- Stop API mid-checkout → ticket may stay `PENDING`; reconcile via admin tools (stretch)

## Inspect it

```sql
SELECT id, status, "referenceCode" FROM "Ticket" ORDER BY "createdAt" DESC LIMIT 5;
SELECT id, status, "webhookVerified" FROM "Transaction" ORDER BY "createdAt" DESC LIMIT 5;
```

Tour: [purchase-pipeline](../code-tours/purchase-pipeline.md)

## Prove it

```bash
npm run academy:quest-02
```

## Infinito

`RegistrationModule` + `PaymentsModule` + `qr-queue`.
