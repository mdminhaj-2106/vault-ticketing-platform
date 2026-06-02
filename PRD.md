# Product Requirements Document: Vault

> [!NOTE]
> **Project 01 — Vault** acts as the high-scale registration, payment, and identity system that serves as the structural foundation and learning model for the **Infinito 2K26** sports fest platform.

---

## 1. Executive Summary

### Overview
**Vault** is a multi-tenant, high-performance event ticketing platform built to handle high-concurrency ticket sales, group dynamic registrations, cryptographic identity generation, and real-time operational dashboard metrics. Venues and organizations can create events, while buyers can discover events, form groups, purchase tickets, and secure digital entry tokens.

### Value Proposition
Vault eliminates the common failure modes of traditional ticketing platforms (such as double-selling, blocking synchronous payment bottlenecks, and validation fraud) by utilizing an asynchronous queue-based architecture, atomic database transactions, and cryptographic offline-verifiable QR credentials.

### MVP Success Statement
The Vault Minimum Viable Product (MVP) must handle concurrent ticket checkouts without overselling, verify payment webhooks with cryptographic security, generate tamper-proof QR tickets, and support a real-time admin control panel.

---

## 2. Product Mission & Principles

*   **Reliability Under Pressure**: Systems must be stateless, transaction-bounded, and queue-driven. The core checkout API should never block on slow external SMTP or payment gateways.
*   **Tamper-Proof Identity**: Access credentials must use secure, separate cryptographic keys. A venue scanner must be able to verify a ticket's integrity instantly, even under poor network conditions (offline validation).
*   **Type-Safe Operations**: Maintain strict end-to-end type safety from the PostgreSQL database schema through the NestJS API modules up to the Next.js client interface.
*   **Aesthetic Distinction**: The interface must feature a dark-themed, sleek dashboard design utilizing curated color spaces, clear layout lines, responsive structures, and smooth micro-animations.

---

## 3. User Journey Map

The following Mermaid diagram visualizes the primary user flows for event registration, group creation, payment checkout, and physical check-in:

```mermaid
flowchart TD
    %% Define Nodes
    A[Visitor] -->|Register/Login| B(Authenticated User)
    B -->|Browse Events| C{Is Group Event?}
    
    C -->|Yes| D[Create Group OR Join Group via Invite Link]
    C -->|No| E[Proceed to Checkout]
    
    D --> E
    E -->|Initiate Checkout| F[Render Payment Gateway Modal]
    F -->|Process Payment| G{Razorpay Payment Success?}
    
    G -->|Yes: Client Verify| H[Poll/Wait for Webhook]
    G -->|Yes: Webhook Async| I[Enqueue ticket-queue]
    
    I -->|Confirm Ticket & Tx| J[Emit ticket.confirmed event]
    J -->|Trigger Jobs| K[Generate QR Ticket & Send Email]
    
    K -->|Render QR| L[User Dashboard / Credential Display]
    L -->|Scan at Venue| M{Scanner Verify JWT Signature}
    
    M -->|Valid Signature| N[Access Granted & Broadcast Real-Time Scan]
    M -->|Invalid Signature| O[Access Denied]
    
    style A fill:#1a1c23,stroke:#ff8c00,stroke-width:2px,color:#fff
    style L fill:#1a1c23,stroke:#00bfff,stroke-width:2px,color:#fff
    style N fill:#0d2818,stroke:#00ff87,stroke-width:2px,color:#fff
    style O fill:#2b0f10,stroke:#ff3b30,stroke-width:2px,color:#fff
```

---

## 4. MVP Scope Definition

| System Module | In Scope (✅) | Out of Scope (❌) |
|---------------|---------------|-------------------|
| **Identity & Access** | JWT sessions, secure refresh cookies, Google OAuth, resource-level RBAC guards. | SMS-based OTP logins, biological/face scanner integration. |
| **Event Engine** | Dynamic event creation, category filtering, multi-tier capacities, open/close toggle. | Recurring weekly events, coordinate-based map integrations. |
| **Group Registrations** | Group creation, unique invite tokens, member tracking, capped group limits. | Inter-group matchmaking, public group search directories. |
| **Payment Gateway** | Razorpay mock checkout, signature-verified webhook handler, idempotency checks. | Multiple split gateways, automatic refund chargebacks. |
| **Identity System** | Cryptographically signed RS256 bitmask JWTs, dynamic PWA QR codes, offline local validation. | Apple Wallet native passes, NFC-based hardware scanning. |
| **Admin Operations** | WebSockets live event ticket tracker, CSV exporter, manual payment reconciliations, offline conflict logs. | Automated tax invoicing, full inventory tracking. |

---

## 5. System Architecture & Concurrency Control

### A. The Multi-Tier Concurrency Shield
To guarantee that an event or ticket tier cannot be double-booked during intense concurrent purchase spikes, Vault implements a multi-tier concurrency boundary:

```mermaid
graph TD
    A[Client Checkout Request] --> B[1. Redis Optimistic Capacity Check]
    B -->|Passed| C[2. Acquire Redis Distributed Lock]
    B -->|Failed: Out of stock| D[Fail Fast: HTTP 400 Sold Out]
    
    C -->|Locked| E[3. Open PostgreSQL Transaction]
    C -->|Failed to acquire| F[Retry / Return Busy]
    
    E --> G[4. Execute Prisma SELECT FOR UPDATE]
    G -->|Capacity Checked| H[5. Perform Quick Insert]
    H -->|Unique Constraint OK| J[Commit Transaction & Release Lock]
    H -->|Unique Index Violation| K[Rollback & Return Double-Sell Error]
```

1.  **Layer 1 (Optimistic Rate/Capacity Check)**: Store the remaining capacity in Redis (`event:capacity:${eventId}`) and decrement it using atomic `DECRBY`. If the count is $\le 0$, immediately return a "Sold Out" response, bypassing database hits entirely.
2.  **Layer 2 (Redis Distributed Lock)**: Acquire a Redis lock for the user or slot using Redlock to prevent parallel double-submits.
3.  **Layer 3 (Database Row-Level Lock)**: Execute a Raw SQL `SELECT FOR UPDATE` query inside an interactive transaction to lock the event capacity row.
4.  **Layer 4 (Database Unique Constraint)**: Enforce a composite unique index `@@unique([eventId, groupId])` on the `Ticket` table at the PG level. If two concurrent requests bypass application locks, the database engine aborts the second insert.

---

### B. Payment Webhook Processing & Idempotency Engine
Webhooks from payment gateways are delivered via "at-least-once" delivery, causing duplicates. Vault utilizes an asynchronous, signature-verified, state-guarded webhook queue:

```mermaid
sequenceDiagram
    autonumber
    Gateway->>API: POST /webhooks/payment (HMAC Signature)
    API->>API: Verify Signature (HMAC SHA-256)
    alt Invalid Signature
        API-->>Gateway: 400 Bad Request
    else Valid Signature
        API->>DB: INSERT WebhookEvent (id: unique_event_id, status: PENDING)
        alt Unique Event ID Violation (Duplicate Webhook)
            DB-->>API: P2002 Unique Constraint Exception
            API-->>Gateway: 200 OK (Event already registered)
        else Insert Succeeded
            API->>Cache: Enqueue confirm-ticket in BullMQ
            API-->>Gateway: 200 OK (Processed async under 2s)
            Cache->>Worker: Process confirm-ticket job
            Worker->>DB: Open Transaction (SELECT FOR UPDATE on Ticket/Tx)
            alt Invalid State Transition (Out-of-Order Webhook)
                Worker->>DB: Log Skip & Mark Webhook Event Complete
            else Valid Transition
                Worker->>DB: Update Tx status, Emit ticket.confirmed
            end
        end
    end
```

To prevent out-of-order execution (e.g., receiving `payment.refunded` before `payment.captured`), the worker processes state transitions using a strict state-machine filter:
*   **PENDING** $\rightarrow$ **SUCCESS** or **FAILED**
*   **SUCCESS** $\rightarrow$ **REFUNDED**
*   **FAILED** / **REFUNDED** $\rightarrow$ **Terminal States** (No further transitions allowed)

---

## 6. Technical Stack & Schema

### Technology Selection

| Component | Technology | Version | Purpose & Rationale |
|-----------|------------|---------|---------------------|
| Runtime | Node.js | LTS | Unified high-performance JavaScript environment. |
| Backend | NestJS | v10+ | Enforces module boundaries, native dependency injection. |
| Database | PostgreSQL | v16+ | ACID-compliant relational DB to ensure booking integrity. |
| Database ORM | Prisma | v5+ | High-speed, type-safe database queries and migrations. |
| Caching & Queue | Redis | v7+ | Rapid in-memory caching, rate-limiting, and queue store. |
| Queue Runner | BullMQ | v5+ | Reliable, retryable background job orchestration. |
| Frontend | Next.js | v14+ | App router, Server components (RSC) for optimized SEO/FCP. |
| Client State | Zustand | v4+ | Lightweight, frictionless client session storage. |
| Server State | TanStack Query | v5+ | High-efficiency query caching and server-state sync. |
| WebSockets | Socket.io | v4+ | Real-time, bi-directional administrative statistics streaming. |

### Normalized Database Schema (Prisma)

```prisma
datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

generator client {
  provider = "prisma-client-js"
}

enum Role {
  ADMIN
  SCANNER
  BUYER
}


enum RegStatus {
  PENDING
  CONFIRMED
  CANCELLED
  REFUNDED
}

model Organization {
  id           String   @id @default(uuid())
  name         String
  slug         String   @unique
  contactEmail String
  tier         String   @default("FREE") // FREE or PRO
  events       Event[]
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}

model Event {
  id            String         @id @default(uuid())
  organizationId String
  organization  Organization   @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  name          String
  slug          String         @unique
  date          DateTime
  venue         String
  isOpen        Boolean        @default(true)
  category      String
  tiers         TicketTier[]
  tickets       Ticket[]
  groups        Group[]
  staff         StaffAssignment[]
  createdAt     DateTime       @default(now())
  updatedAt     DateTime       @updatedAt
}

model TicketTier {
  id          String   @id @default(uuid())
  eventId     String
  event       Event    @relation(fields: [eventId], references: [id], onDelete: Cascade)
  name        String   // e.g., "VIP", "General"
  price       Float
  capacity    Int
  soldCount   Int      @default(0)
  tickets     Ticket[]
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
}

model User {
  id              String           @id @default(uuid())
  email           String           @unique
  passwordHash    String
  name            String
  phone           String?
  isVerified      Boolean          @default(false)
  role            Role             @default(USER)
  groupsLed       Group[]          @relation("GroupLeader")
  tickets         Ticket[]
  credentialTokens CredentialToken[]
  staffAssignments StaffAssignment[]
  createdAt       DateTime         @default(now())
  updatedAt       DateTime         @updatedAt
}

model StaffAssignment {
  id        String   @id @default(uuid())
  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  eventId   String
  event     Event    @relation(fields: [eventId], references: [id], onDelete: Cascade)
  createdAt DateTime @default(now())

  @@unique([userId, eventId])
}

model Group {
  id          String   @id @default(uuid())
  eventId     String
  event       Event    @relation(fields: [eventId], references: [id], onDelete: Cascade)
  leaderId    String
  leader      User     @relation("GroupLeader", fields: [leaderId], references: [id])
  name        String
  inviteToken String   @unique @default(uuid())
  memberCount Int      @default(1)
  tickets     Ticket[]
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@unique([eventId, inviteToken])
}

model Ticket {
  id             String           @id @default(uuid())
  eventId        String
  event          Event            @relation(fields: [eventId], references: [id])
  tierId         String
  tier           TicketTier       @relation(fields: [tierId], references: [id])
  groupId        String?
  group          Group?           @relation(fields: [groupId], references: [id])
  userId         String
  user           User             @relation(fields: [userId], references: [id])
  status         RegStatus        @default(PENDING)
  referenceCode  String           @unique
  transaction    Transaction?
  credentialToken CredentialToken?
  scanConflicts  ScanConflict[]
  createdAt      DateTime         @default(now())
  updatedAt      DateTime         @updatedAt

  @@unique([eventId, groupId]) // Anti-double-sell unique constraint
}

model Transaction {
  id              String      @id @default(uuid())
  ticketId        String      @unique
  ticket          Ticket      @relation(fields: [ticketId], references: [id], onDelete: Cascade)
  gatewayOrderId  String      @unique // Razorpay Order ID
  gatewayPaymentId String?     @unique // Razorpay Payment ID
  amount          Float
  status          String      @default("PENDING") // PENDING, SUCCESS, FAILED
  webhookVerified Boolean     @default(false)
  createdAt       DateTime    @default(now())
  updatedAt       DateTime    @updatedAt
}

model CredentialToken {
  id            String    @id @default(uuid())
  userId        String
  user          User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  ticketId      String    @unique
  ticket        Ticket    @relation(fields: [ticketId], references: [id], onDelete: Cascade)
  payload       String    @db.Text // Cryptographically signed RS256 JWT
  qrImageUrl    String?   @db.Text
  lastScannedAt DateTime?
  scanCount     Int       @default(0)
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
}

model WebhookEvent {
  id          String    @id // Gateway Event ID
  status      String    // PENDING, PROCESSED, FAILED
  payload     Json
  createdAt   DateTime  @default(now())
  processedAt DateTime?
}

model ScanConflict {
  id                 String   @id @default(uuid())
  ticketId           String
  ticket             Ticket   @relation(fields: [ticketId], references: [id], onDelete: Cascade)
  firstScanDevice    String
  firstScanTime      DateTime
  conflictScanDevice String
  conflictScanTime   DateTime
  resolved           Boolean  @default(false)
  createdAt          DateTime @default(now())
}
```

---

## 7. Core API Endpoint Specification

### A. Authentication & Session Management (`/auth`)

#### `POST /auth/register` (Register User)
*   **Access**: Public
*   **Request Body**:
    ```json
    {
      "email": "user@domain.com",
      "password": "securepassword123",
      "name": "John Doe",
      "phone": "+1234567890 (optional)",
      "role": "BUYER (optional, defaults to BUYER)"
    }
    ```
*   **Response Payload**:
    ```json
    {
      "success": true,
      "data": {
        "user": {
          "id": "uuid",
          "email": "user@domain.com",
          "name": "John Doe",
          "role": "BUYER"
        }
      },
      "timestamp": "2026-06-02T17:12:54.000Z",
      "requestId": "req_123"
    }
    ```

#### `POST /auth/login` (Login User)
*   **Access**: Public
*   **Request Body**:
    ```json
    {
      "email": "user@domain.com",
      "password": "securepassword123"
    }
    ```
*   **Response Payload**:
    ```json
    {
      "success": true,
      "data": {
        "accessToken": "jwt_token_here",
        "user": {
          "id": "uuid",
          "email": "user@domain.com",
          "name": "John Doe",
          "role": "BUYER"
        }
      },
      "timestamp": "2026-06-02T17:12:54.000Z",
      "requestId": "req_123"
    }
    ```
*   **Passthrough Cookies**:
    *   `refreshToken`: Sets `HttpOnly`, `Secure`, `SameSite=Lax` cookie containing the session token to bypass CSRF in browser fetches.

#### `GET /auth/me` (Fetch Current User Session)
*   **Access**: Authenticated (Bearer Token)
*   **Headers**: `Authorization: Bearer <Token>`
*   **Response Payload**:
    ```json
    {
      "success": true,
      "data": {
        "user": {
          "id": "uuid",
          "email": "user@domain.com",
          "name": "John Doe",
          "role": "BUYER"
        }
      },
      "timestamp": "2026-06-02T17:12:54.000Z",
      "requestId": "req_123"
    }
    ```

### B. Events Management (`/events`)

#### `GET /events` (List Events)
*   **Access**: Public
*   **Query Parameters**:
    *   `category` (optional): Filter by event category (e.g. `Sports`).
    *   `isOpen` (optional): Filter by open state (`true` / `false`).
*   **Response Payload**:
    ```json
    {
      "success": true,
      "data": [
        {
          "id": "uuid",
          "name": "Tennis Cup 2026",
          "slug": "tennis-2k26",
          "date": "2026-12-01T09:00:00.000Z",
          "venue": "Grand Center Court",
          "category": "Sports",
          "isOpen": true,
          "tiers": [
            { "id": "uuid", "name": "Standard Pass", "price": 299.0, "capacity": 100 }
          ]
        }
      ],
      "timestamp": "2026-06-02T17:12:54.000Z",
      "requestId": "req_123"
    }
    ```

#### `GET /events/:slug` (Get Event Details by Slug)
*   **Access**: Public
*   **Response Payload**: Standard `ApiResponse` containing the detailed event, matching ticket tiers, and capacity settings.

#### `POST /events` (Create Event - Admin Only)
*   **Access**: Admin (Bearer Token)
*   **Request Body**:
    ```json
    {
      "name": "Tennis Cup 2026",
      "slug": "tennis-2k26",
      "date": "2026-12-01T09:00:00.000Z",
      "venue": "Grand Center Court",
      "category": "Sports",
      "isOpen": true,
      "tiers": [
        { "name": "Standard Pass", "price": 299.0, "capacity": 100 },
        { "name": "VIP Pass", "price": 999.0, "capacity": 20 }
      ]
    }
    ```
*   **Response Payload**: Standard `ApiResponse` containing the created event details and initialized tiers.

### C. Group Registrations (`/groups`)

#### `POST /groups/create` (Create Invitation Group)
*   **Access**: Authenticated (Bearer Token)
*   **Request Body**:
    ```json
    {
      "eventId": "event_uuid_123",
      "name": "Ace Smashers"
    }
    ```
*   **Response Payload**:
    ```json
    {
      "success": true,
      "data": {
        "id": "group_uuid_789",
        "eventId": "event_uuid_123",
        "name": "Ace Smashers",
        "inviteToken": "invite-token-uuid-abc",
        "leaderId": "user_uuid_456",
        "memberCount": 1
      },
      "timestamp": "2026-06-02T17:12:54.000Z",
      "requestId": "req_123"
    }
    ```

#### `POST /groups/join` (Join Existing Group)
*   **Access**: Authenticated (Bearer Token)
*   **Request Body**:
    ```json
    {
      "inviteToken": "invite-token-uuid-abc"
    }
    ```
*   **Response Payload**: Standard `ApiResponse` containing updated group settings and an incremented `memberCount`.

### D. Ticketing & Checkout (`/tickets`)

#### `GET /tickets/setup` (Fetch Demo Setup)
*   **Access**: Public
*   **Response Payload**: Standard `ApiResponse` containing mock database configurations to seed test events and checkout states.

#### `POST /tickets/checkout` (Initiate Purchase Checkout)
*   **Access**: Public / Stub authenticated
*   **Request Body**:
    ```json
    {
      "eventId": "event_uuid_123",
      "tierId": "tier_uuid_456",
      "quantity": 1
    }
    ```
*   **Response Payload**:
    ```json
    {
      "success": true,
      "data": {
        "checkoutId": "ticket_uuid_789",
        "referenceCode": "TKT-A8D9F2G",
        "gatewayOrderId": "order_Lkd9fKdf2sDf",
        "amount": 299.0,
        "status": "PENDING"
      },
      "timestamp": "2026-06-02T17:12:54.000Z",
      "requestId": "req_123"
    }
    ```

#### `POST /tickets/:id/scan` (Check-In Scan - Scanner/Admin Only)
*   **Access**: Scanner / Admin (Bearer Token)
*   **Request Body**:
    ```json
    {
      "qrToken": "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9..."
    }
    ```
*   **Response Payload**:
    ```json
    {
      "success": true,
      "data": {
        "status": "GRANTED",
        "attendeeName": "Buyer User",
        "ticketCode": "TKT-A8D9"
      },
      "timestamp": "2026-06-02T17:12:54.000Z",
      "requestId": "req_123"
    }
    ```

### E. Credentials & Synchronizations (`/credentials`)

#### `GET /credentials/public-key` (Expose RSA Validation Key)
*   **Access**: Public
*   **Response Payload**:
    ```json
    {
      "success": true,
      "data": {
        "publicKey": "-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA..."
      },
      "timestamp": "2026-06-02T17:12:54.000Z"
    }
    ```

#### `POST /credentials/scan/batch` (PWA Offline Outbox Sync)
*   **Access**: Scanner / Admin (Bearer Token)
*   **Request Body**:
    ```json
    {
      "scans": [
        {
          "ticketId": "ticket_uuid_123",
          "scannedAt": 1780283920000,
          "scannerUserId": "scanner_user_uuid"
        }
      ]
    }
    ```
*   **Response Payload**:
    ```json
    {
      "success": true,
      "data": {
        "successIds": ["ticket_uuid_123"],
        "failedIds": [],
        "conflicts": []
      },
      "timestamp": "2026-06-02T17:12:54.000Z",
      "requestId": "req_123"
    }
    ```

### F. Payments Gateway (`/payments`)

#### `POST /payments/razorpay-webhook` (Idempotent Webhook Receiver)
*   **Access**: Public (HMAC Verified)
*   **Headers**: `x-razorpay-signature: hexString`
*   **Request Body**: Raw JSON payload from Razorpay.
*   **Response Payload**:
    ```json
    {
      "success": true,
      "message": "Event queued for execution"
    }
    ```

---

## 8. Core System Workflows & Sequences

### A. User Authentication & Session Security Flow
1.  **Registration Validation**: Inbound `/auth/register` posts undergo validation via class-validator constraints. The service performs email uniqueness checks inside Prisma, hashes passwords using a secure cryptographic hashing engine (`SHA-256`), and seeds the account under roles `BUYER`, `ADMIN`, or `SCANNER`.
2.  **Login Verification**: Authenticating matches input password strings against DB hashes. If matching, the engine reads `JWT_SECRET`, signs an access token (valid 1 day), and assigns a dual passport:
    *   An `accessToken` in the JSON response payload.
    *   A passthrough secure cookie `refreshToken` flagged `HttpOnly` and `SameSite=Lax`.
3.  **Route Protection Guards**: Standard routes use `JwtAuthGuard` to verify JWT session integrity, followed by `RolesGuard` matching user scopes against RBAC decorators (`@Roles`).

### B. Event & Tier Capacity Registry Setup Flow
1.  **Admin Creation**: Admins create events and assign multiple ticket tiers (with custom pricing and capacity bounds) via `POST /events`.
2.  **Redis Cache Bootstrapping**: During database transactions, the events service boots capacity states in Redis using key formatting `event:capacity:${tierId}` setting capacity integers. This allows high-demand tickets to DECR capacities atomically without hitting relational database rows.

### C. Group Registrations & Invitation Loop
1.  **Group Creation**: Authenticated users buy event tickets and create invite pools via `POST /groups/create`. The service generates a unique `inviteToken` (UUID) and marks the creator as group leader (memberCount = 1).
2.  **Joining Loop**: Prospective members access the group using the `inviteToken` via `POST /groups/join`. An active transaction verifies capacity limits and atomically increments `memberCount` in the database, preventing over-joining.

### D. Ticketing Checkout, Queuing, and Validation Pipeline
1.  **Concurrency Shield Checkout**:
    *   Client initiates checkout at `POST /tickets/checkout`.
    *   Redis atomically decrements capacity (`DECRBY`). If remaining capacity <= 0, immediate HTTP 400 is returned.
    *   The service acquires a Redis Redlock and enters a database transaction, invoking a row lock query (`SELECT FOR UPDATE` on `TicketTier`) to lock row inventory.
    *   A ticket is created with a unique `referenceCode` in `PENDING` state.
2.  **Webhook & Queue Dispatch**:
    *   Payment gateway posts webhooks to `POST /payments/razorpay-webhook`.
    *   The signature is verified via HMAC SHA-256. Webhook events are logged in the `WebhookEvent` idempotency table to block duplicates.
    *   The service enqueues a `confirm-ticket` task in a robust **BullMQ** queue background runner.
3.  **Cryptographic Pass Compilation**:
    *   The BullMQ background worker picks up the job, opens a secure transaction, updates ticket/transaction status to `CONFIRMED` in the DB, and emits a `ticket.confirmed` WebSocket event.
    *   The worker retrieves the backend asymmetric **RS256 Private Key** and signs a compact JWT credential claiming sub, tkt, evt, and a compressed **16-bit binary bitmask** representing gate access permissions. The signature is stored in a `CredentialToken` table.
4.  **Local Offline Gate Verification**:
    *   Scanner PWAs fetch and cache the RSA public key via `GET /credentials/public-key` on setup.
    *   When offline, the camera decodes the QR JWT. The Web Crypto API in the browser performs stateless RS256 signature verifications.
    *   Scanned ticket IDs are checked locally against a IndexedDB local cache for double-scans.
    *   Scanned check-ins are buffered locally in IndexedDB as a `PENDING` status.
5.  **Re-Synchronization Batch Sync**:
    *   When the scanner reconnects, the PWA outbox Synchronization Engine automatically posts buffered logs in batches to `POST /credentials/scan/batch`.
    *   The database runs serializable transactions. The first sync logs committed are marked as CONFIRMED.
    *   Duplicate sync logs fail the transaction and log conflicts inside the `ScanConflict` database table, alerting organizers on administrative dashboards.

---

## 9. Offline Mobile Scanning PWA Specifications

### A. Offline Outbox Buffer Architecture (IndexedDB & Dexie.js)
To support seamless gating under poor network environments:
1.  **PWA Service Worker**: Intercepts fetch requests, serving cached shells and assets locally.
2.  **Outbox Storage**: Local scans are stored in IndexedDB using Dexie.js:
    *   Columns: `id (autoIncrement)`, `ticketId`, `scannedAt`, `scannerUserId`, `syncStatus (PENDING, SYNCING, FAILED)`.
3.  **Synchronization Engine**: Service workers listen to the browser `online` events. When a connection is detected, the engine batches pending scans via `POST /credentials/scan/batch`.

### B. Offline Cryptographic Validation (Web Crypto API)
To prevent ticket counterfeiting or code alterations:
*   **Credential Signing**: Signed using an asymmetric **RS256 Private Key** stored securely inside NestJS environment variables.
*   **Public Key Distribution**: Scanner PWAs fetch the matching **RSA Public Key** upon initial authentication and cache it inside IndexedDB.
*   **Stateless Local Check**: The PWA scanner decodes the QR JWT, reads the payload signature, and verifies it locally using the browser's native hardware-accelerated **Web Crypto API**:
    ```javascript
    const isValid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', publicKey, signature, data);
    ```

### C. 16-Bit Payload Bitmask Pattern (Low Density QR)
Large payloads result in dense, complex QR codes that cameras struggle to scan under high-glare gate conditions. Vault encodes ticket statuses, gate categories, and dietary access using a **16-bit binary bitmask**:
*   *Bit 0*: General Gate Access (Allowed/Denied)
*   *Bit 1*: Breakfast Day 1 | *Bit 2*: Lunch Day 1 | *Bit 3*: Dinner Day 1
*   *Bit 4*: Breakfast Day 2 | *Bit 5*: Lunch Day 2 | *Bit 6*: Dinner Day 2
*   *Bit 7*: VIP/Staff Zone Access

The resulting JWT size is restricted to under **150 bytes**, generating high-contrast, low-density QR codes that scan instantly (under 100ms FCP).

---

## 10. Conflict Resolution Protocol (First-to-Sync Wins)

When offline scanners re-establish a connection and sync buffered scans back to the database, a conflict can occur if a ticket was duplicated and scanned at multiple terminals:

```mermaid
flowchart TD
    A[Scanner Reconnects] --> B[Push Batch Scans to Server]
    B --> C[Execute Serializable Prisma Transaction]
    C --> D{Ticket already marked Scanned in DB?}
    
    D -->|No| E[1. Mark status: CONFIRMED in DB]
    E --> F[2. Increment scanCount and commit]
    
    D -->|Yes| G[1. Rollback transaction]
    G --> H[2. Log details to ScanConflict table]
    H --> I[3. Return 409 Conflict: DUPLICATE_OFFLINE_CHECKIN]
```

1.  **First-to-Sync Wins**: The first scan log to reach the PostgreSQL database is marked as valid.
2.  **Duplicate Logging**: Subsequent sync logs for that ticket rollback the transaction, and the engine writes an entry to the `ScanConflict` table detailing:
    *   *First scan device, first scan timestamp.*
    *   *Conflicting scan device, conflicting scan timestamp.*
3.  **Conflict Dashboard**: Organizers use the real-time admin dashboard to monitor `ScanConflict` entries, resolving duplicate tickets manually at the gates.

---

## 11. Phased Implementation Roadmap & Testing Milestones

### Phase 1: Core Foundation & Data Layers (Days 1–3)
*   Scaffold pnpm Turborepo workspace, bootstrap NestJS backend and Next.js frontend projects.
*   Deploy PostgreSQL and Redis Docker Compose environments.
*   Implement Prisma Schema (normalized tiers, webhook tracking, staff assignments).
*   **Testing Milestone**: Database migrations execute cleanly. Automated scripts seed mock organizations and event tiers successfully.

### Phase 2: High-Concurrency APIs & Queues (Days 4–7)
*   Develop transactional checkouts utilizing raw row-level database locks (`SELECT FOR UPDATE`).
*   Establish BullMQ queues (`ticket-queue`, `email-queue`, `credential-queue`) with exponential backoffs.
*   Develop the isolated sandboxed processor to run cryptographic JWT signings and QR generations in background Node.js processes.
*   **Testing Milestone**: Inject 5 identical payment webhooks simultaneously. Verify that only one transaction is committed and exactly one `confirm-ticket` BullMQ job is queued.

### Phase 3: Real-Time Sockets & UI (Days 8–10)
*   Connect TanStack Query with Zustand hydration boundaries in Next.js.
*   Configure socket.io connections for streaming real-time statistics to organizers.
*   Implement camera-based `QRScanner` UI utilizing hardware-accelerated Barcode Detection.
*   **Testing Milestone**: Trigger k6 load test simulating 200 concurrent checkout attempts. Verify zero overselling occurs and page transitions load within 1.5 seconds.

### Phase 4: Offline PWA & Production Hardening (Days 11–12)
*   Develop Service Workers, PWA manifest configurations, and IndexedDB outboxes (Dexie.js).
*   Implement RSA asymmetric ticket signature verifications in Web Crypto.
*   Integrate structured JSON logging (Pino) and Sentry hooks.
*   **Testing Milestone**: Put PWA scanner in airplane mode. Scan a valid ticket QR. Verify that local signature check succeeds, the scan is stored offline, and syncing fires automatically when network is re-established.

