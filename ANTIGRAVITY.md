# ANTIGRAVITY.md

This file provides guidance to the Antigravity agent when working with code in this repository.

## Project Overview

Vault is a multi-tenant, high-performance event ticketing platform built to handle concurrent ticket checkouts without double-selling, secure asynchronous payment gateway reconciliations, and generate cryptographically signed offline-verifiable QR credentials. The system is architected as a Turborepo monorepo comprising a NestJS API backend layer (complete with BullMQ background jobs, Redis locks, and WebSockets) paired with a Next.js App Router client layer to deliver real-time administrative metrics and frictionless user checkouts.

---

## Tech Stack

| Technology | Purpose |
|------------|---------|
| **Turborepo** | Coordinates parallel workspace building, linting, testing, and caching. |
| **Next.js (App Router)** | Client-side frontend with React 19 server components and interactive pages. |
| **NestJS** | Modular, dependency-injected backend REST API, WebSocket server, and BullMQ runner. |
| **Prisma ORM** | Type-safe PostgreSQL model mapping and schema migrations. |
| **PostgreSQL** | Primary transactional database for ACID-compliant event registration and storage. |
| **Redis** | High-speed cache, distributed capacity lock coordinator, and BullMQ store. |
| **MinIO** | S3-compatible local object storage container for signed ticket and export assets. |
| **Shared Types** | Shared typescript contract layer providing a single source of truth between API and Web workspaces. |
| **Jest & Supertest** | Comprehensive backend unit testing and full-flow integration testing. |

---

## Commands

```bash
# Development
npm run dev

# Build
npm run build

# Test
npm run test

# Lint
npm run lint
```

---

## Project Structure

```text
vault/
├── apps/
│   ├── api/                    # NestJS Backend API Server
│   │   ├── src/
│   │   │   ├── main.ts         # Server bootstrapping
│   │   │   ├── app.module.ts   # Assembly of all domains
│   │   │   └── modules/        # Domain modules (auth, events, tickets)
│   │   └── prisma/
│   │       ├── schema.prisma   # DB schema configuration
│   │       └── seed.ts         # Initial workspace seeder
│   └── web/                    # Next.js Frontend Client
│       ├── app/                # Page route layouts and templates
│       └── components/         # Presentation UI blocks
├── packages/
│   └── types/                  # Shared type structures (SSOT)
│       └── index.ts            # Enums, roles, and envelope declarations
├── docker-compose.yml          # Postgres, Redis, and MinIO service orchestrator
├── turbo.json                  # Turborepo task pipeline rules
└── package.json                # Monorepo workspaces definition
```

---

## Architecture

Vault is structured as a **Monorepo** dividing domains into decoupled workspaces linked via TypeScript references:
* **The Shared Contract Layer (`@vault/types`)**: Acts as the Absolute Single Source of Truth (SSOT). All API request payloads, envelope structures (`ApiResponse<T>`), WebSocket topic signatures, and role boundaries are declared here.
* **The Modular Backend (`@vault/api`)**: Features dependency-injected domain modules (e.g. `AuthModule`, `EventModule`, `TicketModule`). Requests map from standard Controllers to Services and down through Prisma ORM to PostgreSQL. Slow tasks are executed asynchronously via BullMQ workers.
* **Concurrency Boundary**: To block double-booking, Vault implements a multi-tier concurrency boundary. Redis decrs capacities atomically before database transactions are opened. All ticket updates use Prisma transactions wrapping a `SELECT FOR UPDATE` query to lock inventory rows.
* **The Web Client (`@vault/web`)**: Next.js App Router layer streaming dynamic dashboards over Socket.io WebSockets and rendering interactive pages utilizing Zustand state machines.

---

## Code Patterns

### Naming Conventions
* **Files & Directories**: Use `kebab-case` exclusively (e.g. `event-registration.controller.ts`).
* **Variables & Functions**: Use `camelCase` (e.g. `confirmTicket`, `gatewayOrderId`).
* **Classes & Interfaces**: Use `PascalCase` (e.g. `CreateEventDto`, `RegistrationService`). Interfaces do **not** prefix with `I` (e.g. use `ApiResponse` instead of `IApiResponse`).

### File Organization
* Every backend capability resides inside an encapsulated **NestJS Module** enclosing its private controllers, services, DTOs, and specs.
* Web routes are placed inside the App Router subfolders (e.g. `app/(dashboard)/tickets/`), while shared presentation interfaces stay inside `components/`.

### Error Handling
* Inbound requests are validated via NestJS `ValidationPipe` leveraging `class-validator` rules with options `whitelist: true` and `forbidNonWhitelisted: true`.
* Custom global exception filters catch errors and map them to a strict, typed envelope signature matching `ApiResponse<T>`:
  ```json
  {
    "success": false,
    "error": {
      "code": "BAD_REQUEST",
      "message": "Reason details"
    },
    "timestamp": "2026-06-02T12:30:00Z",
    "requestId": "uuid"
  }
  ```

---

## Testing

- **Run tests**: `npm run test` (runs unit tests) and `npm run test:e2e` (runs NestJS API E2E integration tests).
- **E2E Browser Testing**: Run `npx playwright test --config=apps/web/playwright.config.ts` to execute comprehensive browser automation journeys across Desktop Chrome, Mobile Chrome, and Tablet Safari viewports, recording trace files, videos, and screenshots.
- **Test location**: Store unit tests adjacent to files with suffix `.spec.ts`. Store NestJS E2E specs in `apps/api/test/` with suffix `.e2e-spec.ts`. Store Playwright browser specs in `apps/web/e2e/` with suffix `.spec.ts`.
- **Pattern**: Unit tests employ mock dependencies to isolate logic blocks. E2E tests run sequentially on a dedicated Postgres database initialized with database seeds.

---

## Fullstack & E2E Integration Rules

- **CORS Configuration**: Always enable CORS on NestJS API bootstrapped configurations (`app.enableCors()`) if Next.js client pages (port 3001) make browser-level fetches targeting NestJS API endpoints (port 3000).
- **React Hydration Lock**: Always implement a client-side hydration lock state (`isHydrated` state in components) on interactive checkout and submit buttons. This guarantees React event listeners are fully hydrated and bound before actions are enabled, preventing dropped clicks in high-speed E2E tests.
- **Redis Cache Flush**: Always flush the Redis cache (`FLUSHALL`) when performing database migration resets or re-seeding, preventing optimistic Redis capacity keys from drifting out-of-sync from PostgreSQL database models.
- **Dynamic E2E Data Fetching**: Never hardcode prices or UUIDs in E2E tests. Fetch setup/metadata parameters dynamically (e.g. from `/tickets/setup`) and parse UI price labels dynamically to calculate totals, preventing test failures caused by database seed index ordering differences.

---

## Validation

Ensure all quality checks pass before submitting code for review:

```bash
# 1. Format check
npm run format

# 2. Linting verification
npm run lint

# 3. Type compile check
npm run typecheck

# 4. Comprehensive test execution
npm run test
```

---

## Key Files

| File | Purpose |
|------|---------|
| `packages/types/index.ts` | [types/index.ts](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/packages/types/index.ts) — Shared type contracts (UserRole, TicketStatus, TransactionStatus, ApiResponse, WsEvents). |
| `apps/api/src/main.ts` | [api/src/main.ts](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/apps/api/src/main.ts) — NestJS backend API application entrypoint. |
| `apps/api/src/app.module.ts` | [api/src/app.module.ts](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/apps/api/src/app.module.ts) — NestJS application root module. |
| `apps/api/src/auth/auth.service.ts` | [api/src/auth/auth.service.ts](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/apps/api/src/auth/auth.service.ts) — Authentication & registration service logic. |
| `apps/web/src/app/page.tsx` | [web/src/app/page.tsx](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/apps/web/src/app/page.tsx) — Next.js frontend primary landing/entry point. |
| `reference/api.md` | [reference/api.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/reference/api.md) — Vault REST endpoints, WebSocket events, and cryptographic claim structures. |
| `reference/architecture.md` | [reference/architecture.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/reference/architecture.md) — Monorepo setup, execution pipelines, and concurrency shield specifications. |
| `reference/database.md` | [reference/database.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/reference/database.md) — PostgreSQL data models, indexes, ER schemas, and seed files. |
| `reference/testing.md` | [reference/testing.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/reference/testing.md) — Visual browser, E2E integrations, and high-concurrency k6 load testing configurations. |
| `docker-compose.yml` | [docker-compose.yml](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/docker-compose.yml) — Container configurations for PostgreSQL, Redis, and MinIO. |
| `package.json` | [package.json](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/package.json) — Monorepo root configuration containing workspaces and run scripts. |
| `turbo.json` | [turbo.json](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/turbo.json) — Turborepo caching pipelines and dependency trees. |

---

## On-Demand Context

The following files are **rules and command files** containing detailed operational workflows that you can reference on demand:

| Topic | File |
|-------|------|
| **API Reference Specifications** | [reference/api.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/reference/api.md) — Complete REST/WebSocket contracts. |
| **System Architecture Specs** | [reference/architecture.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/reference/architecture.md) — Architectural patterns, execution flows, and concurrency shields. |
| **Database & ER Schema** | [reference/database.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/reference/database.md) — Prisma PostgreSQL model maps and optimized indexing strategies. |
| **Testing & Visual E2E** | [reference/testing.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/reference/testing.md) — Visual parallel subagent testing and load simulation criteria. |
| **Codebase Priming** | [.antigravity/commands/prime.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/.antigravity/commands/prime.md) — Preloading contextual understanding of the monorepo workspace. |
| **Rules Generation** | [.antigravity/commands/create-rules.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/.antigravity/commands/create-rules.md) — Steps for compiling and maintaining the global `ANTIGRAVITY.md` file. |
| **PRD Writer** | [.antigravity/commands/create-prd.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/.antigravity/commands/create-prd.md) — Framework for writing feature requirement specs. |
| **Feature Planning** | [.antigravity/commands/plan-feature.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/.antigravity/commands/plan-feature.md) — Creating feature plans as beautiful implementation artifacts. |
| **File Diff Execution** | [.antigravity/commands/execute.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/.antigravity/commands/execute.md) — Standards for using chunked-replace tools (`replace_file_content`) safely. |
| **Commit Protocols** | [.antigravity/commands/commit.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/.antigravity/commands/commit.md) — Standards for atomic, semantic conventional commits. |
| **Web Browser Scraping** | [.antigravity/skills/agent-browser/SKILL.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/.antigravity/skills/agent-browser/SKILL.md) — Operating browser shells and high-speed markdown web scraping. |
| **E2E Test Orchestration** | [.antigravity/skills/e2e-test/SKILL.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/.antigravity/skills/e2e-test/SKILL.md) — Managing concurrent test execution using parallel subagents and shared workspaces. |

---

## Notes

* **Dependency Alignment**: Ensure all sub-workspace dependency versions are synchronized. Packages must only be added inside workspace roots or declared explicitly using npm workspace parameters.
* **Shared Types Usage**: Never copy types manually across backend/frontend packages. Always import interfaces directly from `@vault/types`.
* **State Checkouts**: Always restore deleted codebase reference files selectively from `f771bc1` rather than doing bulk force resets.
