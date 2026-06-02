# Vault - System Architecture Specification

This document details the architectural layers, data flows, and concurrency shields designed to make **Vault** a reliable, high-performance event ticketing system.

---

## 1. Monorepo Organization & Turborepo

Vault is structured as an npm workspaces monorepo managed by **Turborepo** to orchestrate parallel tasks (building, linting, testing, and caching) with zero overhead.

```text
vault/ (root)
├── apps/
│   ├── api/          # NestJS Backend (REST, WebSocket, Queue workers)
│   └── web/          # Next.js Frontend (React Server Components, Zustand)
└── packages/
    └── types/        # Shared TypeScript contracts (Single Source of Truth)
```

---

## 2. Multi-Tier Concurrency Shield

To prevent double-selling of tickets during concurrent ticket spikes, Vault implements a multi-layered boundary:

```mermaid
graph TD
    A[Client Request] --> B[1. Redis Optimistic Capacity Decr]
    B -->|Passed| C[2. Acquire Redis Distributed Lock]
    B -->|Failed| D[HTTP 400: Sold Out]
    
    C -->|Acquired| E[3. Open PostgreSQL Transaction]
    C -->|Lock Timeout| F[Retry / HTTP 429]
    
    E --> G[4. Prisma SELECT FOR UPDATE]
    G -->|Capacity Checked| H[5. Quick Insert / Ticket Reservation]
    H -->|Commit Success| I[Emit ticket.confirmed event]
```

### Layer 1: Redis Optimistic Capacity Decrement
* **Action**: Cache remaining capacity of each ticket tier in Redis (`event:capacity:${tierId}`).
* **Verification**: Prior to database interaction, execute an atomic `DECRBY`. If the returned value is `< 0`, immediately fail fast with `HTTP 400 Sold Out`, bypassing expensive DB connections.

### Layer 2: Redis Distributed Locking
* **Action**: Acquire a temporary distributed lock on the ticket tier during checkout.
* **Purpose**: Serializes transaction initialization for the specific tier.

### Layer 3: Database Transaction row lock
* **Action**: Inside the database transaction boundary, execute a row lock:
  ```typescript
  const tier = await tx.ticketTier.findUnique({
    where: { id: tierId },
    select: { id: true, remainingCapacity: true },
  });
  // Execute a raw Prisma raw query or lock operation equivalent to:
  // SELECT remainingCapacity FROM "TicketTier" WHERE id = $1 FOR UPDATE
  ```
* **Purpose**: Locks the inventory row against concurrent writes until transaction commits or aborts.

---

## 3. Asynchronous Execution Pipeline

To maintain high responsiveness, slow actions are immediately pushed out of the request-response thread:

```mermaid
sequenceDiagram
    participant Client
    participant Controller
    participant Redis Lock
    participant DB
    participant Queue (BullMQ)
    participant Worker (BullMQ)

    Client->>Controller: POST /api/tickets/checkout
    Controller->>Redis Lock: Acquire lock
    Controller->>DB: Open Transaction & Lock rows
    DB-->>Controller: Confirmed reservation
    Controller->>Queue: Enqueue ticket.confirmed job
    Controller-->>Client: Return HTTP 201 (Pending Checkout)
    
    Note over Queue, Worker: Async background execution
    Worker->>Queue: Poll job
    Worker->>DB: Generate QR code & sign JWT
    Worker->>Worker: Send SMTP confirmation
```

* **Core Principles**:
  1. REST APIs return quickly by creating a "Pending" ticket reservation and returning a gateway transaction token (e.g., Razorpay).
  2. Complete confirmation, QR generation, signing, and email dispatches are pushed to **BullMQ** running on Redis.
  3. Real-time client updates are pushed via **WebSockets** over the `/arena` namespace.
