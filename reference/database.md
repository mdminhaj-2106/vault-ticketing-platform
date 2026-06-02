# Vault - Database Schema & Data Models Specification

This document details the PostgreSQL schema, indexes, model associations, and seed parameters using **Prisma ORM** as the database layer.

---

## 1. Relational Database Schema Mapping

The core database structures support multi-tenancy, capacity management, and offline ticket verification.

```mermaid
erDiagram
    Organization ||--o{ User : manages
    Organization ||--o{ Event : hosts
    Event ||--|{ TicketTier : pricing
    Event ||--o{ Group : forms
    User ||--o{ Ticket : purchases
    TicketTier ||--o{ Ticket : issues
    Ticket ||--o{ ScanLog : audits
    Ticket ||--o{ Transaction : processes
```

### Models Definitions

#### `Organization`
The tenant container. Venues or event managers.
* `id` (UUID, Primary Key)
* `name` (String)
* `slug` (String, Unique)
* `createdAt` (DateTime)

#### `User`
* `id` (UUID, Primary Key)
* `email` (String, Unique)
* `password` (String, hashed)
* `role` (Enum: `ADMIN` | `SCANNER` | `BUYER`)
* `organizationId` (UUID, Optional, relation to `Organization`)

#### `Event`
* `id` (UUID, Primary Key)
* `name` (String)
* `slug` (String, Unique)
* `description` (String)
* `date` (DateTime)
* `venue` (String)
* `isOpen` (Boolean)
* `category` (String)
* `isGroupEvent` (Boolean)
* `groupSizeMin` (Int, Optional)
* `groupSizeMax` (Int, Optional)
* `organizationId` (UUID, relation to `Organization`)

#### `TicketTier`
Houses the capacities and pricing for specific seating/passes.
* `id` (UUID, Primary Key)
* `eventId` (UUID, relation to `Event`)
* `name` (String)
* `price` (Int, in minor units/cents)
* `totalCapacity` (Int)
* `remainingCapacity` (Int)

#### `Ticket`
* `id` (UUID, Primary Key)
* `eventId` (UUID, relation to `Event`)
* `tierId` (UUID, relation to `TicketTier`)
* `userId` (UUID, relation to `User`)
* `groupId` (UUID, Optional, relation to `Group`)
* `referenceCode` (String, Unique, e.g. `TKT-A8D9F2G`)
* `status` (Enum: `PENDING` | `CONFIRMED` | `CANCELLED` | `REFUNDED`)
* `qrSignature` (String, RS256 JWT string)
* `createdAt` (DateTime)

#### `ScanLog`
Logs scans at checkpoints.
* `id` (UUID, Primary Key)
* `ticketId` (UUID, relation to `Ticket`)
* `scannedBy` (UUID, relation to `User` with role `SCANNER`)
* `scannedAt` (DateTime)
* `status` (Enum: `GRANTED` | `DENIED_DUPLICATE` | `DENIED_INVALID`)

---

## 2. Key Database Indexes & Optimizations

To support high-concurrency selects and prevent double check-ins under intense lookups, the following database indexes are applied:

1. **Unique Event Slug**: `CREATE UNIQUE INDEX event_slug_idx ON "Event"(slug);`
   * Ensures high-speed lookups during event landing page displays.
2. **Ticket Reference Code**: `CREATE UNIQUE INDEX ticket_ref_idx ON "Ticket"(referenceCode);`
   * High-speed validation of checks-in.
3. **Compound Scan Log Index**: `CREATE INDEX scan_log_ticket_time ON "ScanLog"(ticketId, scannedAt);`
   * Enables immediate duplicate scan lookups at physical entry gates.
4. **Idempotency Payment Index**: `CREATE UNIQUE INDEX transaction_gateway_id ON "Transaction"(gatewayOrderId);`
   * Prevents reprocessing of identical Razorpay success hooks.
