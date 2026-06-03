# Architecture Contract — 10 questions

Answer without docs. If stuck, use the code pointer and re-try after the quest.

---

### 1. Why does the payment webhook verify signature, enqueue a job, and return 200—without confirming the ticket in the handler?

**Hint:** O(1) verify vs expensive DB; gateway retries; worker owns confirmation.  
**Code:** `apps/api/src/payments/payments.service.ts` — `verifySignature`, `processWebhook`, `ticketQueue.add`  
**Quest:** [Q04](./quests/Q04-webhook-idempotency.md)

---

### 2. Why `prisma.$transaction()` when creating ticket + payment record?

**Hint:** Orphan registration if payment step fails mid-flight.  
**Code:** `apps/api/src/checkout/checkout.service.ts`  
**Tour:** [concurrency-shield](./code-tours/concurrency-shield.md)

---

### 3. Why separate signing secret/key for QR vs auth JWT?

**Hint:** Compromise isolation; QR verified offline by scanners without auth server.  
**Code:** `RSA_*` env vars vs `JWT_SECRET`; credential signing in ticket processor  
**Quest:** [Q05](./quests/Q05-qr-scan.md)

---

### 4. What if Redis goes down during WebSocket broadcast?

**Hint:** Single-node still works locally; multi-node needs Pub/Sub (Arena). Vault admin WS is single-process for Academy.  
**Code:** `apps/api/src/redis/redis.service.ts`, `arena.gateway.ts`

---

### 5. Why does adding a new sport/event need zero backend code change?

**Hint:** Dynamic `Event` rows + admin CRUD, not hardcoded routes per sport.  
**Code:** `apps/api/src/events/`, Prisma `Event` model

---

### 6. Cache TTL 5s vs 60s on leaderboard vs event list?

**Hint:** Change frequency vs staleness tolerance.  
**Code:** `events.service.ts` Redis TTL; reference/architecture.md

---

### 7. Why Redis Pub/Sub if one server instance?

**Hint:** Horizontal scale on fest day; Arena proves two processes.  
**Bridge:** [infinito-bridge.md](./infinito-bridge.md) — Arena → Infinito Sprint 05

---

### 8. What does idempotent mean for webhooks; how enforced?

**Hint:** Same `eventId` twice → one side effect.  
**Code:** `WebhookEvent` unique id + early return in `processWebhook`  
**Quest:** [Q04](./quests/Q04-webhook-idempotency.md)

---

### 9. Why return 200 before payment processed?

**Hint:** Stop gateway infinite retries; async processing.  
**Code:** payments controller returns after queue enqueue

---

### 10. Failure mode if confirmation email sent synchronously in HTTP handler at peak?

**Hint:** Timeouts, thread starvation, lost sales.  
**Code:** BullMQ `ticket-queue` / email path in processor  
**Tour:** [purchase-pipeline](./code-tours/purchase-pipeline.md)
