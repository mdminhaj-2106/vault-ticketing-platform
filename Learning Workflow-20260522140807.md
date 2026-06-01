# Learning Workflow

## PREFACE — WHY THIS EXISTS (AND WHY IT CHANGED)
The previous roadmap had ten projects. Ten small, themed, isolated exercises — each teaching one concept at a time. The problem: engineers who finish ten small projects know ten isolated concepts. They do not know how those concepts combine under pressure. They have never felt the weight of a system where a queue failure breaks a payment, where a caching decision changes whether 2,000 users get a fast response or a timeout, where a schema mistake made in Week 1 costs three days in Week 6.
**This version has three projects.**
Each one is large. Each one is integrated — meaning every layer (schema, API, queues, caching, WebSockets, auth, frontend) is present and connected. Each one takes 10–14 days with a real team working on it in parallel tracks. Each one produces something you can demo, load-test, and show to someone outside the team.
The goal is not to teach concepts. The goal is to build the _instinct_ for how production systems behave — so that when you are building Infinito for real, you are not encountering these problems for the first time.
> **The Rule:** Every concept in these projects maps directly to a decision already made in the Infinito architecture. You are not learning in a vacuum. You are pre-building Infinito with different data.
* * *
## HOW THESE PROJECTS FIT THE TIMELINE

```dpr
VACATION (5 weeks)
  ├── Project 01 — Weeks 1–2 (Backend track + Frontend track, parallel)
  ├── Project 02 — Weeks 3–4 (Full team, integrated)
  └── Architecture Contract + Infinito Scaffold — Week 5
        (Seniors scaffold the real Infinito monorepo while juniors
         complete stretch goals and write ADRs for what they built)

COLLEGE SEMESTER → Infinito sprints begin
  Project 03 runs in Week 1–2 of college as a bridge sprint,
  overlapping with Infinito Sprint 01 (foundation).
  Its output directly becomes Infinito's monitoring + CI/CD layer.
```

This structure means **Phase 1 ends with the team having built two substantial systems, having scaffolded the real Infinito repo, and having one more project that bleeds directly into production work.** There is no hard line between "learning mode" and "build mode." The learning ends when Infinito begins shipping.
* * *
* * *
# PROJECT 01 — VAULT: A MULTI-TENANT EVENT TICKETING PLATFORM
**Subtitle:** _Build the registration + payment + identity system you'll rebuild for Infinito — but for concerts._
**Difficulty:** 3.5 / 5
**Duration:** 10–12 days (Vacation Weeks 1–2)
**Who Builds It:** Full team in parallel tracks. Backend pair owns the API + schema + queues. Frontend pair owns the full user-facing UI. Seniors architect and review across both tracks.
* * *
## What Vault Is
Vault is a stripped-down but fully production-patterned ticketing platform. Organizations (venues) create events. Users discover events, form groups (if the event has group tickets), purchase tickets via a payment gateway, and receive a signed QR identity credential they present at the venue door. A scanner interface verifies the credential — online or offline. An admin dashboard shows real-time ticket counts, revenue, and scan activity.
Vault is not a toy. It has real async flows, real payment idempotency, real signed tokens, and a real caching layer. It handles concurrent purchases without double-selling. It sends confirmation emails through a queue, not inline. Its QR codes are tamper-proof.
It is also not Infinito. The domain is different enough that the team must _think_ about every decision rather than copy-pasting from the architecture doc.
* * *
## System Scope
### Backend (NestJS + PostgreSQL + Redis + BullMQ)
**Schema — six core models:**

```scss
Organization    → id, name, slug, contactEmail, tier (FREE/PRO)
Event           → id, orgId, name, slug, date, venue, capacity,
                  ticketPrice, groupSizeMin, groupSizeMax,
                  isGroupEvent, isOpen, category
User            → id, email, passwordHash, name, phone,
                  isVerified, role (ADMIN/SCANNER/BUYER)
Group           → id, eventId, leaderId, name, inviteToken,
                  memberCount (cached)
Ticket          → id, eventId, groupId?, userId?,
                  status (PENDING/CONFIRMED/CANCELLED/REFUNDED),
                  referenceCode (unique), transactionId
Transaction     → id, gatewayOrderId, gatewayPaymentId,
                  amount, status, webhookVerified, ticketId
CredentialToken → id, userId, ticketId, payload (signed JWT),
                  qrImageUrl, lastScannedAt, scanCount
```

**API surface — what gets built:**

```elixir
POST   /auth/register                      Public
POST   /auth/login                         Public
POST   /auth/refresh                       Cookie-authenticated
DELETE /auth/logout                        Authenticated

GET    /events                             Public (cached, ISR-equivalent)
GET    /events/:slug                       Public (cached)
POST   /events                             ORG_ADMIN
PATCH  /events/:id/toggle                  ORG_ADMIN (open/close)

POST   /groups                             Authenticated (create + become leader)
GET    /groups/:id                         Authenticated
POST   /groups/:id/join                    Authenticated (via inviteToken)
DELETE /groups/:id/members/:userId         Group Leader / Admin

POST   /tickets                            Authenticated (initiate purchase)
GET    /tickets/mine                       Authenticated
POST   /tickets/:id/cancel                 Self / Admin
POST   /webhooks/payment                   Public (signature verified)
POST   /payments/verify                    Authenticated (client callback)

GET    /credentials/mine                   Authenticated (returns QR image URL)
POST   /credentials/scan                   SCANNER / ADMIN
GET    /credentials/validate/:payload      Public (offline-safe)

GET    /admin/events/:id/stats             ORG_ADMIN (realtime via WS)
GET    /admin/tickets                      ORG_ADMIN (filterable, paginated)
GET    /admin/tickets/export               ORG_ADMIN (CSV)
PATCH  /admin/tickets/:id/reconcile        ORG_ADMIN (manual payment fix)
```

**Async queue system (BullMQ):**

```yaml
ticket-queue:
  Job: confirm-ticket
    → Update Transaction(SUCCESS) + Ticket(CONFIRMED)
    → Emit ticket.confirmed event
  Retries: 5, exponential backoff
  Dead-letter queue: ticket-dlq

email-queue:
  Job: send-confirmation  → triggered by ticket.confirmed event
  Job: send-cancellation
  Retries: 3
  Provider: Nodemailer + Ethereal (mock SMTP, no real email)

credential-queue:
  Job: generate-credential
    → Build signed JWT payload
    → Generate QR image (qrcode library)
    → Upload to S3 / local MinIO
    → Update CredentialToken.qrImageUrl
  Triggered by: ticket.confirmed event
  Retries: 3
```

**Caching layer (Redis):**

```cs
event:{slug}           TTL: 60s   Invalidated on: event update / toggle
events:list:page:{n}   TTL: 60s   Invalidated on: any event update
admin:stats:{eventId}  TTL: 5s    Invalidated on: ticket confirmation / scan
rate-limit:auth:*      TTL: window-based (login: 10 req/15min/IP)
```

**WebSocket gateway:**
One namespace: `admin`. Only ORG\_ADMIN role can connect. Emits:
*   `ticket.confirmed` with updated event capacity count
*   `credential.scanned` with scan details and running total
**Security requirements (non-negotiable for this project):**
*   Webhook handler: verify HMAC signature before touching the database. Return 200 immediately. Do nothing else.
*   All ticket purchase endpoints: `prisma.$transaction()` — purchase creation + payment record creation are atomic
*   Anti-double-sell: `@@unique([eventId, groupId])` on Ticket enforced at DB level
*   Credential JWT uses a separate signing secret from auth JWT
*   Bcrypt rounds: 12
*   Rate limiting on auth endpoints via `@nestjs/throttler` with Redis backend
*   `ValidationPipe` with `whitelist: true, forbidNonWhitelisted: true` globally
* * *
### Frontend (Next.js App Router)
**Pages and rendering strategy:**

```sql
/                         SSG    Landing — Vault branding, featured events
/events                   ISR    (revalidate: 60s) All open events, filterable
/events/[slug]            ISR    Event detail, ticket purchase CTA
/auth/login               CSR    Login form
/auth/register            CSR    Register form
/dashboard                CSR    My tickets, my groups, my QR
/dashboard/ticket/[id]    CSR    Individual ticket detail + QR display
/scan                     CSR    QR scanner interface (camera access)
/admin/events             CSR    Admin event management
/admin/events/[id]        CSR    Real-time ticket count, scan feed (WebSocket)
/admin/tickets            CSR    All tickets, search, filter, CSV export
```

**Component requirements:**
*   `TicketPurchaseFlow` — multi-step: event → group → payment summary → gateway → confirmation. Must handle the payment gateway modal, the pending state while webhook fires, and the confirmation screen that appears when `ticket.confirmed` arrives via WebSocket or polling fallback.
*   `QRDisplay` — full-screen QR with auto-brightness. Download button. Shows ticket reference, event name, buyer name.
*   `QRScanner` — uses device camera. Decodes JWT. Shows participant details and ticket status. Works offline (local signature verification). Logs scan to server async.
*   `AdminStatsPanel` — WebSocket-driven live counts. Capacity bar, scan rate per hour, revenue total.
*   `SkeletonLoader` — every list and data page has a skeleton. No blank flashes.
*   `ErrorBoundary` — every dashboard widget is isolated. One broken widget doesn't kill the page.
**State management:**
*   TanStack Query for all server state
*   Zustand for: current user session, scanner app state (offline scan buffer)
*   No context API for data
* * *
## What Every Engineer Builds

| Person | Ownership |
| ---| --- |
| Senior Backend A | Schema design, transaction engine, credential JWT system, security hardening review |
| Senior Backend B | BullMQ workers (all three queues), webhook handler, Redis caching layer, WebSocket gateway |
| Senior Frontend | Next.js architecture, design tokens, component contracts, ISR strategy, scanner PWA |
| Junior Backend A | AuthModule (register, login, refresh, logout, guards, RBAC) |
| Junior Backend B | EventsModule + GroupsModule + TicketsModule (API layer, DTOs, service layer) |
| Junior Frontend A | Public pages (landing, events list, event detail) + auth pages |
| Junior Frontend B | Dashboard pages (my tickets, QR display) + admin portal |

* * *
## Integration Tests Required (Non-Negotiable)
Before the project is considered complete, these integration tests must pass:

```sql
1. Register → login → create group → invite link → second user joins group
2. Purchase ticket (group) → mock webhook fires → ticket CONFIRMED → QR generated
3. Purchase ticket twice for same group/event → second returns 409 Conflict
4. Send mock webhook 5 times for same order → DB shows exactly one CONFIRMED ticket
5. QR scan with valid credential → returns participant info
6. QR scan with tampered payload → returns 401 Invalid Signature
7. Admin toggles event closed → GET /events returns isOpen: false, cached TTL
8. Admin stats WebSocket → ticket confirmed → stats panel updates within 2s
```

* * *
## Concepts Locked In After This Project
After building Vault, every engineer can answer — without looking anything up — every question that will come up when building Infinito's registration, payment, and QR identity modules. The domain is different; the architecture is identical.

| Vault Concept | Infinito Direct Equivalent |
| ---| --- |
| Ticket purchase engine | Registration engine |
| Group ticketing | Team registration |
| Payment webhook idempotency | Razorpay webhook idempotency |
| `prisma.$transaction()` for purchase + transaction | Prisma transaction for registration + payment |
| Credential JWT with separate signing secret | QR identity with separate `QR_SIGNING_SECRET` |
| QR scanner with offline signature check | Volunteer QR scanner at fest venue |
| Admin real-time stats via WebSocket | Admin real-time registration count |
| BullMQ credential-queue | Infinito `qr-queue` |
| Redis cache on event list (TTL: 60s) | Infinito event list cache (TTL: 60s) |
| Anti-double-sell `@@unique` constraint | Anti-duplicate registration `@@unique([eventId, teamId])` |

* * *
## Stretch Goals (For Engineers Who Finish Early)
*   Implement a waitlist: when event is at capacity, offer waitlist registration. Auto-promote on cancellation with a BullMQ job.
*   Add a `POST /admin/tickets/reconcile-all` endpoint that finds all `PENDING` transactions older than 30 minutes and attempts payment re-verification.
*   Add k6 load test: simulate 200 concurrent ticket purchases for an event with capacity 150. Verify no overselling occurs.
*   Implement offline scan buffering: scanner stores scans in `localStorage` when offline, syncs when online. (This exact feature ships in Infinito.)
* * *
* * *
# PROJECT 02 — ARENA: A LIVE SPORTS TOURNAMENT PLATFORM
**Subtitle:** _Build Infinito's operational core — match scheduling, live scores, leaderboards, and multi-role operations — before you build it for real._
**Difficulty:** 4 / 5
**Duration:** 12–14 days (Vacation Weeks 3–4)
**Who Builds It:** Full team. This is the first time every layer is integrated simultaneously. Backend and frontend work in parallel against a shared API contract agreed on Day 1.
* * *
## What Arena Is
Arena is a live tournament management platform. Tournament organizers create sports events, seed brackets, schedule matches, and publish results in real time. Athletes registered in the system can view their fixtures, see live scores, and track standings on a leaderboard. Venue staff (scorekeepers) have a dedicated interface to submit score updates — every update broadcasts instantly to all connected clients. A multi-role access system controls who can do what: organizer, scorekeeper, athlete, and public viewer.
Unlike Vault (which is about registration and identity), Arena is about **live operations** — the system running on the day of the event. This is exactly what Infinito's operational phase looks like during the fest.
Arena is not a toy. It has Redis Pub/Sub-backed WebSockets for multi-node broadcasting. It has a caching strategy for read-heavy leaderboard queries. It has RBAC with a role escalation workflow. It has structured logging with request IDs across the entire request lifecycle.
* * *
## System Scope
### Backend (NestJS + PostgreSQL + Redis + BullMQ + WebSockets)
**Schema — seven core models:**

```scss
Tournament      → id, name, slug, sport, status (DRAFT/ACTIVE/COMPLETED),
                  organizerId, startDate, endDate, description
Participant     → id, tournamentId, userId, teamName, collegeName,
                  seeding (nullable), isEliminated, registeredAt
User            → id, email, passwordHash, name, role
                  (SUPER_ADMIN / ORGANIZER / SCOREKEEPER / ATHLETE / PUBLIC)
RoleRequest     → id, userId, requestedRole, justification,
                  status (PENDING/APPROVED/REJECTED), reviewedBy, reviewedAt
Match           → id, tournamentId, round, stage (GROUP/QF/SF/FINAL),
                  participantAId, participantBId, scoreA, scoreB,
                  winnerId, status (SCHEDULED/LIVE/COMPLETED/CANCELLED),
                  scheduledAt, venueId, streamUrl
Leaderboard     → id, tournamentId, participantId, points, wins, losses,
                  draws, goalsFor, goalsAgainst, rank
                  (recomputed after every match completion)
Announcement    → id, tournamentId?, title, body, isPinned, isPublished,
                  targetRole (null = all), publishedAt, createdById
ActivityLog     → id, userId, action, metadata (JSON), ipAddress, createdAt
```

**API surface:**

```elixir
POST   /auth/register                         Public
POST   /auth/login                            Public
POST   /auth/refresh                          Cookie-authenticated
GET    /auth/sessions                         Authenticated (list active sessions)
DELETE /auth/sessions/:sessionId              Authenticated (revoke session)

GET    /tournaments                           Public (cached)
GET    /tournaments/:slug                     Public (cached)
POST   /tournaments                           ORGANIZER / ADMIN
PATCH  /tournaments/:id/status                ORGANIZER / ADMIN (DRAFT→ACTIVE→COMPLETED)

GET    /tournaments/:id/bracket               Public (cached, revalidate on match update)
GET    /tournaments/:id/schedule              Public (cached)
GET    /tournaments/:id/leaderboard           Public (Redis-cached, TTL: 30s)

POST   /matches                               ORGANIZER / ADMIN
PATCH  /matches/:id/score                     SCOREKEEPER / ORGANIZER / ADMIN
                                              → triggers WS broadcast + leaderboard recompute
PATCH  /matches/:id/status                    ORGANIZER / ADMIN (SCHEDULED→LIVE→COMPLETED)

GET    /announcements                         Authenticated (filtered by role)
POST   /announcements                         ORGANIZER / ADMIN
PATCH  /announcements/:id/publish             ORGANIZER / ADMIN

POST   /role-requests                         Authenticated (request SCOREKEEPER / ORGANIZER role)
GET    /role-requests                         ADMIN (list all pending)
PATCH  /role-requests/:id/review              ADMIN (approve / reject)

GET    /admin/activity-log                    ADMIN (searchable, date-range filterable)
GET    /admin/tournaments/:id/export          ADMIN (CSV: all participants + results)
```

**WebSocket gateway (Redis Pub/Sub backed, multi-node safe):**

```coffeescript
Namespace: /arena

Authentication: JWT on handshake — connection rejected if token invalid

Rooms (clients join on connect):
  global                              → global announcements
  tournament:{tournamentId}           → score updates for that tournament
  match:{matchId}                     → per-match live commentary (stretch)

Events emitted by server:
  score_update      → { matchId, scoreA, scoreB, status }
  match_completed   → { matchId, winnerId, leaderboard snapshot }
  announcement      → { title, body, isPinned }
  bracket_updated   → { tournamentId, bracket tree }

How it works across multiple server instances:
  PATCH /matches/:id/score (hits Server A)
    → Update DB
    → redis.publish('arena:score_update', payload)
  All NestJS instances subscribe to 'arena:*'
    → Each instance emits to its connected clients
  Result: clients on Server B see the update from Server A's DB write
```

**Caching layer (Redis):**

```cs
tournament:{slug}                TTL: 60s    Invalidated on: tournament update
tournaments:list                 TTL: 60s    Invalidated on: any tournament update
leaderboard:{tournamentId}       TTL: 30s    Invalidated on: match completion
bracket:{tournamentId}           TTL: 30s    Invalidated on: match status change
announcements:tournament:{id}    TTL: 120s   Invalidated on: new announcement
```

**Background jobs (BullMQ):**

```sql
leaderboard-queue:
  Job: recompute-standings
    → Called after every match completion
    → Recalculates points, wins, rank for all participants
    → Updates Leaderboard table
    → Publishes new standings to Redis for WS broadcast
  Retries: 3

notification-queue:
  Job: broadcast-announcement
    → Called when admin publishes an announcement
    → Emits to relevant WS rooms
    → (Stretch: sends push notification via Web Push API)
  Retries: 2

audit-queue:
  Job: write-activity-log
    → Every sensitive action (role change, score update, match status change)
      is enqueued here, not written synchronously
    → Prevents activity logging from adding latency to hot paths
```

**Structured Logging (Pino via NestJS):**
Every log line must include:

```json
{
  "requestId": "uuid",
  "userId": "uuid or null",
  "module": "MatchesService",
  "action": "updateScore",
  "durationMs": 47,
  "statusCode": 200,
  "timestamp": "2026-06-01T12:00:00Z"
}
```

A `LoggingInterceptor` attaches `requestId` (generated at request boundary) to every log in that request's lifecycle via `AsyncLocalStorage`. This is the exact pattern used in Infinito's production monitoring.
**RBAC with Role Escalation:**
The four non-public roles require different trust levels:
*   `ATHLETE` → self-registration via standard sign-up
*   `SCOREKEEPER` → must submit a role request; ORGANIZER or ADMIN approves
*   `ORGANIZER` → must submit a role request; ADMIN approves
*   `SUPER_ADMIN` → seeded in DB; cannot be requested
The role escalation workflow:

```sql
User submits POST /role-requests with justification
  → RoleRequest created (status: PENDING)
  → notification-queue: notify all admins
Admin reviews via PATCH /role-requests/:id/review
  → If APPROVED: User.role updated, ActivityLog entry written
  → If REJECTED: User notified (notification-queue)
```

This is directly analogous to Infinito's Campus Ambassador and Volunteer role upgrade workflow.
* * *
### Frontend (Next.js App Router)
**Pages and rendering strategy:**

```sql
/                           SSG    Arena landing — featured tournaments, sports
/tournaments                ISR    All active tournaments (revalidate: 60s)
/tournaments/[slug]         ISR    Tournament detail, bracket view, schedule
/tournaments/[slug]/live    CSR    Live score feed (WebSocket) + leaderboard
/auth/login                 CSR
/auth/register              CSR
/dashboard                  CSR    My tournament registrations, my matches
/scorekeeper                CSR    Scorekeeper interface — enter match scores
/admin/tournaments          CSR    Tournament management
/admin/matches              CSR    Match scheduling + status management
/admin/role-requests        CSR    Review pending role escalation requests
/admin/activity-log         CSR    Audit trail, searchable
```

**Component requirements (the ones that require real engineering):**
*   `LiveBracketViewer` — tournament bracket rendered as an SVG tree. Updates in real-time as `bracket_updated` events arrive. Winner highlighted. Current LIVE match pulsing indicator.
*   `LiveScoreFeed` — WebSocket-driven. Displays last 10 score updates across all matches in the tournament. Each update slides in from the top. No full re-render.
*   `LeaderboardTable` — polls via TanStack Query (staleTime: 30s) with WebSocket invalidation trigger. Animated rank change when position changes.
*   `ScorekeeperPanel` — form to submit score for an assigned match. Optimistic UI: score shows updated immediately, reverts if server rejects. Only shows matches assigned to this scorekeeper.
*   `AnnouncementBanner` — pinned announcements appear at top of all pages. WebSocket-driven. Dismissable per session.
*   `RoleRequestFlow` — multi-step form: select role → write justification → submit. Admin approval UI with one-click approve/reject.
**Offline / resilience requirements:**
*   WebSocket reconnect with exponential backoff — if the connection drops, the client retries silently and re-joins its rooms on reconnect
*   Leaderboard falls back to polling (every 10s) if WebSocket is unavailable
*   Score submission form works without WebSocket — HTTP only, shows a "Live updates paused" indicator
* * *
## What Every Engineer Builds

| Person | Ownership |
| ---| --- |
| Senior Backend A | Schema design, RBAC guards, role escalation workflow, structured logging (Pino + AsyncLocalStorage), activity audit system |
| Senior Backend B | WebSocket gateway + Redis Pub/Sub, BullMQ (leaderboard-queue + notification-queue), caching layer |
| Senior Frontend | Next.js architecture, design system (sports-appropriate tokens), WebSocket client library, reconnect logic |
| Junior Backend A | AuthModule (building on Vault's auth, add session list + revoke), AnnouncementsModule |
| Junior Backend B | TournamentsModule + MatchesModule + LeaderboardModule (API layer + service layer) |
| Junior Frontend A | Public pages + live bracket viewer + leaderboard table |
| Junior Frontend B | Scorekeeper panel + admin portal (role requests, match management, activity log) |

* * *
## API Contract Agreement (Day 1 Ritual)
Before a single line of code is written, the full team runs a **90-minute API contract session:**
*   Senior Backend A + Senior Frontend co-author the full API surface in a shared doc
*   Every endpoint gets: HTTP method, path, request shape, response shape, auth requirement
*   This contract is **frozen** for the first 5 days. Frontend mocks against it. Backend implements it.
*   On Day 6, a 30-minute sync validates alignment before integration begins.
This session exists because the costliest mistake in parallel development is discovering on Day 8 that the frontend expected `{ data: { matches: [] } }` and the backend returns `{ matches: [] }`. That mistake costs half a day. The API contract session prevents it.
* * *
## Integration Tests Required (Non-Negotiable)

```sql
1. Role request submitted → admin approves → user.role updated → ActivityLog entry written
2. Scorekeeper updates match score → DB updated → WS event emitted to all clients in tournament room
3. Two NestJS instances running: score update on instance A → client on instance B receives WS event
4. Match completed → leaderboard-queue job runs → Leaderboard table updated → cached value invalidated
5. Admin publishes announcement → WS event emitted → clients in global room receive it
6. Expired access token → 401 returned → refresh endpoint issues new pair
7. Revoked refresh token → 401 returned → no new token issued
8. GET /leaderboard → Redis cache hit (verify no DB query via query log)
9. Admin exports tournament CSV → file contains all participants with correct results
```

* * *
## Concepts Locked In After This Project

| Arena Concept | Infinito Direct Equivalent |
| ---| --- |
| WebSocket + Redis Pub/Sub (multi-node) | Infinito score\_update, announcement, bracket\_updated |
| `score_update` event to `tournament:{id}` room | Infinito `score_update` to `event:{eventId}` room |
| Leaderboard recompute via BullMQ | Infinito `LeaderboardModule` computed from match results |
| RBAC with role escalation workflow | Infinito CA/Volunteer role upgrade, admin approval |
| Structured logging with requestId | Infinito `LoggingInterceptor` with `AsyncLocalStorage` |
| Activity audit log | Infinito `ActivityLog` model + write-through pattern |
| Announcement system (role-filtered, WS-broadcast) | Infinito `AnnouncementsModule` |
| API contract session (Day 1) | Replicated for every Infinito sprint |
| Redis Pub/Sub across instances | Infinito multi-container WebSocket scaling |

* * *
## Stretch Goals
*   Implement full bracket generation algorithm: seed N teams → generate single-elimination bracket with correct match seeding (1v8, 2v7, etc.)
*   Add a "commentary feed" per match: scorekeepers can add text commentary events (e.g., "Goal by Team A, 34'") that broadcast live to the match room
*   k6 load test: simulate 300 concurrent clients connected to the same tournament WebSocket room. Verify all receive the score update within 500ms.
*   Implement Web Push notifications: when a match goes LIVE, push a notification to subscribed athletes. (This is a P2 feature in Infinito — building it here means it's ready to copy.)
* * *
* * *
# PROJECT 03 — GROUNDWORK: INFINITO'S PRODUCTION INFRASTRUCTURE LAYER
**Subtitle:** _The project that directly ships into Infinito. Build the CI/CD pipeline, monitoring stack, and observability layer that the platform runs on._
**Difficulty:** 4 / 5
**Duration:** 10–12 days (College Week 1–2, runs alongside Infinito Sprint 01)
**Who Builds It:** This is a _full team_ project, but it runs in parallel with Infinito Sprint 01. The output of Groundwork **is** Infinito's infrastructure. There is no throw-away work here.
* * *
## What Groundwork Is
Groundwork is not an application. It is the operational foundation that Infinito runs on. It consists of:
1. **The Infinito monorepo scaffold** — fully configured Turborepo workspace with NestJS + Next.js, ready for feature development
2. **The CI/CD pipeline** — GitHub Actions workflows for lint, type-check, unit test, integration test, and deploy
3. **The local development environment** — Docker Compose with all services, one-command startup
4. **The monitoring and observability stack** — Sentry (error tracking), structured logging, health check endpoint, uptime monitoring, Slack alerting
5. **The load testing infrastructure** — k6 scripts for registration burst simulation, with results tracked as a milestone gate
6. **The deployment configuration** — Railway / DigitalOcean deployment scripts, environment variable management strategy, staging environment setup
This project is serious because doing it well requires understanding everything that came before. You cannot write a meaningful CI/CD pipeline without knowing what tests to run. You cannot configure meaningful alerts without knowing which failure modes matter. You cannot write a useful k6 load test without understanding the registration engine's concurrency model.
* * *
## Deliverables (These All Ship Directly to Infinito)
### Deliverable 1: The Monorepo

```php
infinito-2k26/
├── apps/
│   ├── api/                    # NestJS — fully bootstrapped
│   │   ├── src/
│   │   │   ├── main.ts         # Global pipes, Swagger, Pino logger
│   │   │   ├── app.module.ts
│   │   │   ├── config/         # ConfigModule with Joi validation
│   │   │   ├── common/         # Guards, decorators, interceptors, filters
│   │   │   ├── prisma/         # PrismaModule + PrismaService
│   │   │   └── modules/        # Empty module stubs for each feature
│   │   ├── prisma/
│   │   │   ├── schema.prisma   # Full schema from architecture doc
│   │   │   └── seed.ts         # Test data seeder
│   │   └── Dockerfile
│   └── web/                    # Next.js — fully bootstrapped
│       ├── app/
│       │   ├── (public)/       # Route groups scaffolded
│       │   ├── (auth)/
│       │   ├── (dashboard)/
│       │   └── (admin)/
│       ├── components/
│       │   └── ui/             # Primitive components (Button, Input, Badge, Skeleton)
│       └── Dockerfile
├── packages/
│   └── types/                  # Shared TypeScript types between API and web
├── docker-compose.yml          # NestJS + Next.js + PostgreSQL + Redis + MinIO
├── docker-compose.test.yml     # Test environment (separate DB, no Redis rate limiting)
├── turbo.json
└── package.json
```

**Definition of done:** `docker-compose up` starts all services in under 90 seconds. `GET /health` returns `{ status: 'healthy', db: true, redis: true }`. Swagger is accessible at `/api/docs`. The full Prisma schema migrates cleanly. Seed script populates test data.
* * *
### Deliverable 2: The CI/CD Pipeline

```markdown
# .github/workflows/ci.yml — what this must do:

On every PR to develop or main:
  Job 1 — validate (parallel):
    - npm ci
    - eslint + prettier check
    - tsc --noEmit (type check, zero errors policy)
    - jest unit tests (apps/api)

  Job 2 — integration (sequential, after validate):
    - Spin up postgres:16 + redis:7 as service containers
    - prisma migrate deploy on test DB
    - jest integration tests (supertest, real DB)
    - Report test coverage (fail if < 60%)

  Job 3 — build check:
    - docker build apps/api (verify no build errors)
    - docker build apps/web (verify Next.js builds cleanly)

On push to main only:
  Job 4 — deploy (after all above pass):
    - Push Docker images to registry
    - Trigger Railway / DO deployment via API
    - Run smoke test against staging URL
    - Post result to #deployments Slack channel
```

**The pipeline is blocked until it goes green on a real PR.** The PR for this deliverable adds a dummy endpoint. If the pipeline doesn't catch a deliberately introduced type error and a deliberately failing unit test, it's not done.
* * *
### Deliverable 3: Monitoring Stack
**Sentry (error tracking):**
*   Backend: `@sentry/nestjs` configured with source maps
*   Frontend: `@sentry/nextjs` configured with source maps
*   Both send to the same Sentry project with environment tags (`local` / `staging` / `production`)
*   Every unhandled exception surfaces in Sentry with full stack trace and request context (requestId, userId)
*   Test it: introduce a deliberate crash in a test endpoint. Verify Sentry captures it with the right context.
**Health check endpoint:**

```typescript
GET /health → {
  status: 'healthy' | 'degraded',
  db: boolean,
  redis: boolean,
  queueDepth: { email: number, payment: number, qr: number },
  uptime: number,
  version: string,  // git SHA from CI environment variable
  timestamp: string
}
```

The health check is used by:
*   Docker's `HEALTHCHECK` directive (container restart on failure)
*   Better Uptime (external ping every 60s)
*   The CI smoke test after deployment
**Structured logging (Pino):**
*   All NestJS logs go through Pino with JSON output
*   Log levels: `error` in production, `info` in staging, `debug` locally
*   Every request logs: `requestId`, `method`, `path`, `statusCode`, `durationMs`, `userId`
*   The `LoggingInterceptor` attaches `requestId` to `AsyncLocalStorage` so every log within a request lifecycle includes it automatically
**Alerting (Slack webhooks):**
Configure these five alerts. Each must fire at least once in a test run before the project is considered done:

```yaml
Alert 1: API down (Better Uptime)
  Trigger: /health returns non-200 for 2 consecutive checks
  Message: "🚨 Infinito API is DOWN. Check: <link>"

Alert 2: Error rate spike (Sentry)
  Trigger: > 10 errors in 5 minutes
  Message: "⚠️ Error rate spike. Top issue: <issue name>"

Alert 3: Payment DLQ has jobs (Bull-Board webhook)
  Trigger: payment-dlq queue depth > 0
  Message: "🔴 CRITICAL: Payment job in dead-letter queue. Manual review needed."

Alert 4: Slow API (custom middleware)
  Trigger: Any request takes > 3s (log it; batch report to Slack every 10 min)
  Message: "🐌 Slow requests detected. Slowest: <endpoint> at <duration>ms"

Alert 5: Staging deploy succeeded / failed
  Trigger: CI deployment job completion
  Message: "✅ Staging deployed: <commit SHA>" or "❌ Staging deploy FAILED"
```

* * *
### Deliverable 4: Load Testing Infrastructure (k6)
Three k6 scripts, each runnable with one command:
**Script 1:** **`registration-burst.js`**

```sql
Scenario: Registration window opens
VUs: ramp from 0 → 500 over 30s, hold for 60s, ramp down
Target endpoint: POST /registrations
Expected: < 1% error rate, p99 < 1500ms, zero duplicate registrations
Assertion: After test, DB query confirms unique (eventId, teamId) constraint holds
```

**Script 2:** **`leaderboard-read.js`**

```yaml
Scenario: Fest day — everyone checking standings
VUs: 300 constant
Target endpoint: GET /leaderboard/:eventId
Expected: p99 < 200ms (cache should absorb this), > 99% from Redis cache
Assertion: Check Redis cache hit rate via INFO stats before and after
```

**Script 3:** **`websocket-connections.js`**

```sql
Scenario: Live score update broadcast
VUs: 200 WebSocket clients connected to same event room
Action: Admin sends one score update
Expected: All 200 clients receive the event within 1s
Assertion: Measure time from HTTP PATCH → WS receive on each client
```

The load test results are the **gate for Infinito Sprint 08**. They are not run once and forgotten — they are run after every major backend change starting from Sprint 05.
* * *
### Deliverable 5: Runbook (First Draft)
A 3-page operations document at `/docs/runbook.md`:

```markdown
Section 1: Starting the System
  - Local dev: docker-compose up
  - Staging deploy: how to trigger manually
  - Production deploy: who approves, what the command is

Section 2: The Five Most Likely Failures
  (These are exactly the "3 AM Scenarios" from the execution strategy)
  - Each scenario: what you'll see, what to check, how to fix it
  - Includes the specific dashboard / log query for each

Section 3: Rollback Procedure
  - How to revert a bad production deploy in under 5 minutes
  - How to restore from a PostgreSQL backup
  - Who to call if neither of these works

Section 4: Monitoring Dashboards
  - Where each monitoring tool lives (URLs, not descriptions)
  - What each alert means and who owns the response
```

This document is **maintained** throughout the Infinito build. It is a living artifact. Every incident — even in staging — gets a one-paragraph postmortem added to it.
* * *
## Why This Project Runs During College
Groundwork is deliberately placed at the start of college semester for two reasons:
First, it is the lowest-risk high-value work. Setting up CI/CD and monitoring does not require all 7 engineers working full-time. Seniors can drive the pipeline and monitoring setup while juniors validate by running it. The work is parallelizable.
Second, it front-loads the operational maturity that makes Phase 2 (feature sprints) survivable. Teams that set up monitoring after features are built discover production failures they were already having. Teams that set up monitoring before discover them in staging where it costs nothing.
* * *
## Concepts Locked In After This Project
This project does not teach a single new architectural concept. It operationalizes everything. After Groundwork:
*   Every engineer has run the full Infinito stack locally
*   Every PR goes through lint, type-check, and tests automatically
*   Every error in staging shows up in Sentry with context
*   The team knows exactly which alerts to trust and which thresholds to set
*   The k6 scripts exist and will catch regressions
*   The runbook exists and is not being written at 2 AM on fest day
* * *
* * *
# THE ARCHITECTURAL CONTRACT
By the end of Projects 01 and 02 (before college starts), every engineer on the team must be able to answer these questions without referring to any document:
1. Why does the payment webhook handler verify the signature, enqueue a job, and return 200 — and do nothing else?
2. Why do we use `prisma.$transaction()` when creating a ticket/registration alongside its payment record?
3. Why does the QR/credential JWT use a different signing secret than the auth JWT?
4. What happens if Redis goes down while a score update is being broadcast to 300 WebSocket clients?
5. Why does adding a new sport to Infinito require zero code changes to the backend?
6. What is the difference between a cache TTL of 5 seconds and 60 seconds on the leaderboard — and when does each apply?
7. Why do we need Redis Pub/Sub even if we only run one server instance?
8. What does "idempotent" mean in the context of a payment webhook, and how do we enforce it technically?
9. Why does the webhook handler return 200 even if it hasn't processed the payment yet?
10. What is the failure mode if we send a confirmation email synchronously inside the HTTP request handler during peak load?
If someone cannot answer any of these, that is a signal — not a failure. It means a gap needs a dedicated 30-minute session, not more solo reading.
* * *
* * *
# PROGRESSION MAP

```verilog
AFTER PROJECT 01 (Vault):
  ✓ Can design a relational schema from requirements, not from copying
  ✓ Understands JWT auth, refresh token rotation, RBAC — built it, didn't read it
  ✓ Understands idempotent payment processing — survived sending the webhook 5 times
  ✓ Understands signed credential tokens and offline verification
  ✓ Can wire BullMQ: queue → worker → retry → DLQ
  ✓ Understands Redis caching (TTL, invalidation) from direct experience
  ✓ Has written integration tests that caught a real concurrency bug

AFTER PROJECT 02 (Arena):
  ✓ Understands WebSocket + Redis Pub/Sub — proved it works across two processes
  ✓ Can design and implement a role escalation workflow
  ✓ Understands structured logging with request ID propagation
  ✓ Has run an API contract session and built against a frozen interface
  ✓ Has implemented a leaderboard with real-time invalidation
  ✓ Understands multi-layer caching strategy by data change frequency

AFTER PROJECT 03 (Groundwork):
  ✓ The team has shipped a PR through a real CI/CD pipeline
  ✓ Every engineer has seen an error in Sentry with full context
  ✓ The team has run a load test and read the results
  ✓ The runbook exists — team knows what to do when things break
  ✓ Infinito's entire infrastructure layer is production-ready
  ✓ Ready to build features, not infrastructure
```

* * *
> **A note on the themes.** Vault is not a concert ticketing app. Arena is not a sports platform. They are Infinito's registration engine and Infinito's live operations layer, wearing different clothes. The themes exist to force genuine thinking — you cannot copy-paste the architecture doc when the entities are called `CredentialToken` and `Participant` instead of `QRIdentity` and `Registration`. The concepts transfer. The code does not. That gap is where learning happens.
* * *
_Document version: 2.0 | Infinito Engineering Academy | May 2026Companion documents: Architecture Roadmap v1.0 · Team Execution Strategy v2.0_