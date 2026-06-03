# Code tour — Purchase pipeline

```mermaid
sequenceDiagram
  participant Web as checkout/page
  participant API as CheckoutController
  participant DB as PostgreSQL
  participant Q as ticket-queue
  participant W as TicketProcessor
  participant WS as ArenaGateway

  Web->>API: POST checkout
  API->>DB: transaction reserve PENDING
  API-->>Web: gatewayOrderId
  Web->>API: POST webhook simulated
  API->>Q: confirm-ticket
  W->>DB: CONFIRMED + credential
  W->>WS: ticket.confirmed
```

Files:

1. `apps/web/src/app/checkout/page.tsx` — UI + simulated webhook delay
2. `apps/api/src/checkout/checkout.controller.ts`
3. `apps/api/src/checkout/checkout.service.ts`
4. `apps/api/src/payments/payments.service.ts`
5. `apps/api/src/queues/processors/ticket.processor.ts`
