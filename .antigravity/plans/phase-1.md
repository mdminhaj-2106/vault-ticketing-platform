# Feature Plan: Phase 1 (Core Foundation & Data Layers)

> [!NOTE]
> This plan has been generated through detailed analysis of the Vault reference files and is optimized for one-pass execution success. It implements **Phase 1: Core Foundation & Data Layers** of the main system architecture and incorporates a comprehensive, enterprise-grade testing strategy covering Unit, Integration, and End-to-End (E2E) testing.

---

## 📋 Feature Overview & Business Value

Setting up the core data layer is the foundational step of the entire Vault platform. It provides the database schema, ORM mappings, container infrastructure, and seeded data models necessary for checkout transactions, offline credential validations, and real-time dashboard analytics. 

Establishing a rock-solid foundation at this stage directly influences the reliability, performance, and security of the entire ticket sales lifecycle, making early and rigorous testing highly critical.

---

## 🏗️ Architectural Design & Scope

### Feature Type
New Capability & Core Infrastructure Setup

### Complexity
Medium

### Systems Affected
- **Docker Infrastructure**: PostgreSQL, Redis, and MinIO service availability.
- **Backend API (`apps/api`)**: Prisma integration, database modules, Exception handling, and environment variables.
- **Shared Types (`packages/types`)**: Alignment between Postgres enum definitions and TypeScript contracts.

### Dependencies
- `prisma` and `@prisma/client` for database mapping.
- `ts-node` for running the database seeder locally.

### Out-of-Scope Boundaries
- High-concurrency checkout API rate limiters and locks (Phase 2).
- BullMQ asynchronous queues & worker processors (Phase 2).
- Webhook endpoints and verification strategies (Phase 2).
- Front-end user interfaces or components (Phase 3).

---

## 📖 Context References

### Mandatory Codebase Files to Read
- [PRD.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/PRD.md#L160-L341) - Target Prisma PostgreSQL schema.
- [ANTIGRAVITY.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/ANTIGRAVITY.md) - Code style, naming conventions, and validation script rules.
- [packages/types/index.ts](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/packages/types/index.ts) - SSOT types to match status and role enums.

### Files to Modify
- `apps/api/package.json` - Add dependency packages.
- `apps/api/src/app.module.ts` - Integrate the database modules.

### New Files to Create
- `.env` (Root workspace directory) - Local database and service connection parameters.
- `apps/api/prisma/schema.prisma` - DB tables, keys, indexes, and constraints.
- `apps/api/prisma/seed.ts` - Database seeder script populating test events, tiers, and users.
- `apps/api/src/prisma/prisma.service.ts` - NestJS client lifecycle wrapper.
- `apps/api/src/prisma/prisma.module.ts` - Dependency injection provider module for Prisma.
- `apps/api/src/prisma/prisma.service.spec.ts` - **[NEW]** Prisma client Unit Tests.
- `apps/api/test/prisma-db.integration-spec.ts` - **[NEW]** Schema constraint & Database Integration Tests.
- `apps/api/test/app-db.e2e-spec.ts` - **[NEW]** Monorepo API bootstrapping & service E2E Tests.

---

## 🛠️ Step-by-Step Tasks

### Phase 1: Infrastructure & Package Setup

#### Task 1.1: UPDATE `apps/api/package.json`
- **IMPLEMENT**: Add `prisma` as a `devDependency` and `@prisma/client` as a `dependency`.
- **IMPORTS**: Ensure workspace resolution works smoothly.
- **VALIDATION**: Run `npm install` from the root workspace to link the new node modules.
```json
"dependencies": {
  ...
  "@prisma/client": "^5.22.0"
},
"devDependencies": {
  ...
  "prisma": "^5.22.0"
}
```

#### Task 1.2: CREATE `.env` in root
- **IMPLEMENT**: Define database connection strings matching the parameters in `docker-compose.yml`.
- **VALUES**:
```env
DATABASE_URL="postgresql://vault_user:vault_secure_pass@localhost:5432/vault?schema=public"
REDIS_URL="redis://localhost:6379"
PORT=3000
```
- **VALIDATION**: Make sure Docker PostgreSQL container starts properly when running `docker compose up -d postgres`.

---

### Phase 2: Schema Realization & Type Alignment

#### Task 2.1: CREATE `apps/api/prisma/schema.prisma`
- **IMPLEMENT**: Implement the complete database schema matching the design in the PRD.
- **CONSTRAINTS**:
  - `@@unique([eventId, groupId])` on the `Ticket` model to prevent double-booking.
  - Cascade deletes where appropriate (e.g. `onDelete: Cascade` on cascade relationships like `TicketTier`, `StaffAssignment`, `Group`, `Transaction`).
- **INDEXES**: Add optimizations matching those in `reference/database.md`:
  - Unique Event Slug index.
  - Unique Ticket Reference Code index.
  - Compound Scan Log / Scan Conflict index.
  - Idempotency Payment Index on Transaction `gatewayOrderId`.
- **ROLE ALIGNMENT NOTE**: To align with `packages/types/index.ts` UserRole (`ADMIN` | `SCANNER` | `BUYER`), map role mappings or consolidate standard roles in the prisma enum:
```prisma
enum Role {
  ADMIN
  SCANNER
  BUYER
}
```
- **VALIDATION**: Generate the client using `npx prisma generate` inside `apps/api`.

---

### Phase 3: NestJS Integration & Prisma Services

#### Task 3.1: CREATE `apps/api/src/prisma/prisma.service.ts`
- **IMPLEMENT**: Define the NestJS wrapper inheriting from `PrismaClient` and implementing `OnModuleInit` to automatically establish the database connection pool.
- **PATTERN**: Use standard NestJS class styling:
```typescript
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
```

#### Task 3.2: CREATE `apps/api/src/prisma/prisma.module.ts`
- **IMPLEMENT**: Group `PrismaService` into a globally accessible NestJS module so it can be imported across other controllers/services without instantiation loops.
```typescript
import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
```

#### Task 3.3: UPDATE `apps/api/src/app.module.ts`
- **IMPLEMENT**: Include `PrismaModule` in the root NestJS imports.
- **VALIDATION**: Compile check using `npm run build --workspace=@vault/api`.

---

### Phase 4: Data Seeding Engine

#### Task 4.1: CREATE `apps/api/prisma/seed.ts`
- **IMPLEMENT**: A seed file that checks for existing entries and builds mock records if they do not exist:
  1. A root `Organization` (e.g., "Infinito Academy", Slug: `infinito-academy`).
  2. An `Event` (e.g., "Infinito Sports Fest 2026", Slug: `infinito-2k26`).
  3. Two `TicketTier` options:
     - "General Admission" (Price: 499.0, Capacity: 4000).
     - "VIP Pass" (Price: 1499.0, Capacity: 1000).
  4. Three baseline mock users matching each user role:
     - `admin@vault.com` (Role: `ADMIN`)
     - `scanner@vault.com` (Role: `SCANNER`)
     - `buyer@vault.com` (Role: `BUYER`)
- **VALIDATION**: Configure `prisma.seed` path in `apps/api/package.json`:
```json
"prisma": {
  "seed": "ts-node prisma/seed.ts"
}
```

---

### Phase 5: Comprehensive Test Creation

#### Task 5.1: CREATE `apps/api/src/prisma/prisma.service.spec.ts` (Unit Test)
- **IMPLEMENT**: A test file that verifies the NestJS `PrismaService` initializes correctly, implements the lifecycle hooks (`onModuleInit`, `onModuleDestroy`), and wraps `PrismaClient` actions safely.
```typescript
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from './prisma.service';

describe('PrismaService (Unit)', () => {
  let service: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PrismaService],
    }).compile();

    service = module.get<PrismaService>(PrismaService);
  });

  it('should be defined and inherit from PrismaClient', () => {
    expect(service).toBeDefined();
    expect(service.$connect).toBeDefined();
    expect(service.$disconnect).toBeDefined();
  });
});
```

#### Task 5.2: CREATE `apps/api/test/prisma-db.integration-spec.ts` (Database Integration Test)
- **IMPLEMENT**: An integration test suite running against a Docker database instance that tests actual Prisma queries and database integrity rules.
- **TEST SCENARIOS**:
  - **Schema Validation**: Verify insertion, query, and deletion operations on `Organization`, `Event`, `TicketTier`, and `User` models.
  - **Unique Constraints**: Test the `@@unique([eventId, groupId])` constraint on `Ticket` by trying to save identical ticket slots and expecting a duplicate-key error.
  - **Cascade Deletes**: Verify that deleting an `Organization` automatically cascades and deletes linked `Event`s, `TicketTier`s, and `User` assignments.
  - **Indices Verification**: Assert retrieval of events by unique `slug` operates cleanly under a transaction sandbox.

#### Task 5.3: CREATE `apps/api/test/app-db.e2e-spec.ts` (Bootstrap E2E Test)
- **IMPLEMENT**: An E2E test utilizing `supertest` and the fully instantiated NestJS application instance.
- **TEST SCENARIOS**:
  - **Bootstrapping**: Verify that the entire application boots successfully and connects to the underlying PostgreSQL and Redis databases without timing out.
  - **Service Inter-connectivity**: Query root/health route and assert response structures while ensuring DB queries are executed seamlessly.
  - **Seed Validation**: Execute standard DB checkouts or validations using data models generated from the `prisma/seed.ts` script to guarantee consistent test environments.

---

## 🧪 Comprehensive Testing Strategy

A reliable production roll-out requires tests at every level of the software cycle. By shifting test-driven practices to the start, we protect against DB schema errors, migration failures, and misaligned types.

```
       ▲
      / \
     /   \           E2E Tests: Monorepo API bootstrapping & integrations
    / E2E \          (Low quantity, high system visibility & confidence)
   /-------\
  /         \        Integration Tests: DB schemas, cascade deletes, indices
 /  INTEGR  \        (Medium quantity, real Docker database interactions)
/-------------\
/             \      Unit Tests: Service instantiation & lifecycle checks
/    UNIT     \      (High quantity, mock systems, fast execution)
/---------------\
```

### 🔬 Test Levels Overview

| Test level | Target | Execution Framework | Real Dependencies | Focus |
| :--- | :--- | :--- | :--- | :--- |
| **Unit Tests** | `PrismaService`, Nest modules | Jest (in-memory) | None (Mocked) | Verifies dependency injection, service wrapping, and modular lifecycles. |
| **Integration Tests** | PostgreSQL schemas, constraints, indices, queries | Jest + Prisma Client | PostgreSQL Container | Validates table relations, cascading rules, unique keys, and query efficiency. |
| **E2E Tests** | Monorepo bootstrapping, complete app lifecycles | Jest + NestJS Testing + Supertest | PostgreSQL + Redis Containers | Verifies the fully wired system boots, runs migrations, feeds seeds, and serves HTTP cleanly. |

---

### 💻 Environment Strategy

To prevent test runs from polluting or corrupting development database schemas, tests operate across isolated environments:

1. **Development Environment**: Serves active feature coding, manual UI checks, and local testing.
   - **Database**: Local Docker PG (`vault`) mapped on `5432`.
   - **Data**: Seeded dynamically with `prisma/seed.ts`.
2. **Testing & CI Environment**: Serves unit, integration, and E2E validation scripts.
   - **Database**: Mapped on a dedicated test database (e.g., `vault_test` on `5432`) to isolate transactions.
   - **Lifecycle**: Database schema is fully wiped and migrated (`prisma migrate reset --force`) automatically at the start of the integration suite.

---

### 🏁 Quality Gates (Entry & Exit Criteria)

#### Entry Criteria
Before a Pull Request is allowed to trigger full integration testing:
- [ ] Code must pass static linting rules (`npm run lint`).
- [ ] TypeScript must compile successfully and report zero type errors (`npm run typecheck`).
- [ ] Prisma schema file must validate successfully (`npx prisma validate`).

#### Exit Criteria
Before Phase 1 is officially declared "Done" and ready for Phase 2:
- [ ] **100%** of automated unit, integration, and E2E test suites pass successfully.
- [ ] Database migrations execute cleanly from clean Docker states.
- [ ] Minimum test coverage on `apps/api/src/prisma` modules is **85%**.
- [ ] Zero high/critical defects remain open.

---

## 📋 Test & Manual Validation Checklist

### ⚙️ Automated Test Execution Commands
Run the following tasks from the root workspace directory to run the full testing suite:

```bash
# 1. Start Infrastructure Services
docker compose up -d postgres redis

# 2. Deploy database migrations and generate schema client
npx prisma migrate dev --name init --schema=apps/api/prisma/schema.prisma

# 3. Seed Mock Database Records
npx prisma db seed --schema=apps/api/prisma/schema.prisma

# 4. Run Static Code Checks
npm run typecheck
npm run lint

# 5. Execute Unit Test Suite
npm run test --workspace=@vault/api

# 6. Execute Integration & E2E Test Suite
# (Runs migrations and resets the test database safely before running)
DATABASE_URL="postgresql://vault_user:vault_secure_pass@localhost:5432/vault_test?schema=public" \
npm run test:e2e --workspace=@vault/api
```

---

### 📝 Manual Validation Steps
- Verify table creations in PostgreSQL:
  `docker exec -it vault_postgres psql -U vault_user -d vault -c "\dt"`
- Verify seeding operations print success metrics to standard output.
- Check generated client files inside NestJS dependencies folder.
- Inspect the PostgreSQL schema constraints visually:
  `docker exec -it vault_postgres psql -U vault_user -d vault -c "\d tickets"`
