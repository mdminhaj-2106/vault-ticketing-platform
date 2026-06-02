# Vault - Testing & Validation Framework Specification

This document details the testing architecture, E2E validation flows, load-testing protocols, and parallel execution models utilized to maintain Vault's platform integrity.

---

## 1. Unit & Integration Testing

Vault utilizes **Jest** for backend units and integration tests:

### A. Unit Tests (Isolation)
* **Goal**: Test individual business logic boundaries (e.g. `AuthService.login`, `TokenService.sign`).
* **Mocking**: Always mock database connectors (`PrismaClient`), external payment gateways, and SMTP servers.
* **Command**: Run `npm run test` or workspace-specific `npm run test --workspace=@vault/api`.

### B. Integration Tests (E2E API)
* **Goal**: Verify API endpoints end-to-end, including routing, authentication guards, DTO validation, and database state transitions.
* **Testing Setup**: Runs using `supertest` against a real, isolated Postgres container initialized with clean seeds before each test block.
* **Command**: `npm run test:e2e` inside the `apps/api` workspace.

---

## 2. Visual Browser E2E Testing Skill

The `.antigravity/skills/e2e-test/SKILL.md` defines our browser-based visual validation routines.

```mermaid
graph TD
    A[Start Test Suite] --> B[Spin Up AppRunner Subagent]
    A --> C[Spin Up DatabaseVerifier Subagent]
    A --> D[Spin Up BugHunter Subagent]
    
    B -->|Frontend up & UI functional| E[Compile Interactive Checklist Artifact]
    C -->|Schema & capacity integrity checked| E
    D -->|Zero Console / Runtime errors verified| E
    
    E --> F[Run k6 Load Simulation]
```

### The Parallel Subagent Check (Workspace: 'share')
To accelerate comprehensive system verifications, Antigravity concurrent execution spins up three subagents sharing the working directory tree:
1. **`AppRunner`**: Bootstraps the NestJS server (`npm run dev`) and uses Vercel's `agent-browser` shell to perform standard checkouts, login redirects, and visual verifications.
2. **`DatabaseVerifier`**: Inspects database rows, confirms capacity numbers are correctly decremented in PostgreSQL and Redis, and verifies index allocations.
3. **`BugHunter`**: Monitors dev server console prints, audit files, and Socket.io WebSocket connections for unhandled exception loops.

---

## 3. High-Concurrency Load Testing (k6)

To guarantee that Vault handles high-concurrency ticket checkouts without double-selling, a load test script is maintained under `tests/load/registration-burst.js`:

* **Protocol**: **k6** (JavaScript load-testing tool).
* **Load Curve**: Ramp up to 500 Virtual Users (VUs) executing checkout loops simultaneously.
* **Success Criteria**:
  * 0% ticket overselling (PostgreSQL capacity checks and Redis optimistic lock assert zero negative numbers).
  * HTTP error rates `< 1%`.
  * Endpoint p95 latency `< 250ms`.
* **Execution Command**:
  ```bash
  k6 run tests/load/registration-burst.js
  ```

---

## 4. Phase-Wise and Global Validation Pipeline

To maintain platform reliability and prevent regression as new features are integrated, the codebase includes a phase-wise and global validation runner framework located in the `./scripts` folder.

### A. Core Scripts
*   **Phase-Specific Validation**: [scripts/validate-phase-1.sh](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/scripts/validate-phase-1.sh)
    *   Verifies the exact capabilities of Phase 1 (database schemas, cascade delete rules, seeder engines, modular type-safety, and E2E API bootstrapping).
*   **Global All-Phases Validation**: [scripts/validate-all.sh](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/scripts/validate-all.sh)
    *   Triggers all active phase-specific validation scripts sequentially to ensure the entire application builds and runs flawlessly.

### B. Commands & Execution
Run these validation commands directly from the root workspace folder:

```bash
# Validate Phase 1 (Core & Database Layer) specifically
npm run test:phase-1

# Validate All Application Phases & Gates
npm run test:all
```

### C. Validation Pipeline Gates
Every validation run executes the following automated quality gates in sequence:
1.  **Infrastructure Initialization**: Boots up local Docker containers (`postgres` and `redis`).
2.  **Schema Projection**: Project Prisma models to the isolated `vault_test` PostgreSQL instance (`prisma db push --accept-data-loss`).
3.  **Idempotent Data Seeding**: Seeds test records (test organizations, events, tiers, and users).
4.  **Static Quality Verification**: Checks TypeScript compiling (`npm run typecheck`) and runs code linters (`npm run lint`).
5.  **Modular Unit Testing**: Executes service-level unit tests.
6.  **Sequential E2E / Integration Testing**: Runs transactional API and database specs sequentially (using Jest's `--runInBand` flag) to prevent cross-test database state pollution.
