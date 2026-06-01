# Execution Workflow

* * *
## TABLE OF CONTENTS
1. [The Core Philosophy](https://claude.ai/chat/48b6755f-4d12-4b6a-84e9-78b1bc7464c7#1-the-core-philosophy)
2. [Team Role Map](https://claude.ai/chat/48b6755f-4d12-4b6a-84e9-78b1bc7464c7#2-team-role-map)
3. [The Phase Plan](https://claude.ai/chat/48b6755f-4d12-4b6a-84e9-78b1bc7464c7#3-the-phase-plan)
4. [Skill Roadmap — Who Learns What, When, Why](https://claude.ai/chat/48b6755f-4d12-4b6a-84e9-78b1bc7464c7#4-skill-roadmap)
5. [Sprint Structure](https://claude.ai/chat/48b6755f-4d12-4b6a-84e9-78b1bc7464c7#5-sprint-structure)
6. [Knowledge Transfer Mechanisms](https://claude.ai/chat/48b6755f-4d12-4b6a-84e9-78b1bc7464c7#6-knowledge-transfer-mechanisms)
7. [The Gamification System — Infinito XP](https://claude.ai/chat/48b6755f-4d12-4b6a-84e9-78b1bc7464c7#7-the-gamification-system)
8. [Deliverables & Milestones](https://claude.ai/chat/48b6755f-4d12-4b6a-84e9-78b1bc7464c7#8-deliverables--milestones)
9. [Risk Analysis & Mitigation](https://claude.ai/chat/48b6755f-4d12-4b6a-84e9-78b1bc7464c7#9-risk-analysis--mitigation)
10. [Tool Ecosystem](https://claude.ai/chat/48b6755f-4d12-4b6a-84e9-78b1bc7464c7#10-tool-ecosystem)
* * *
## 1\. THE CORE PHILOSOPHY
### The Three Laws of This Team
**Law 1: Understanding Before Output** You are not allowed to write code you cannot explain. If you can't explain _why_ a piece of code exists, you don't commit it — you ask, learn, then write it yourself. This is not about slowing down. It's about not building on sand.
**Law 2: Build First, Then Generalize** You will not do 3 weeks of tutorials before touching the project. You will install NestJS, hit a real error, understand why it happened, fix it, and _then_ go learn the concept properly. Tutorial-first learning is passive. Error-driven learning is permanent.
**Law 3: The Projects Are Warm-Up, Not the Game** The two vacation projects (Vault and Arena) are preparation for Infinito. They are not the destination. When college starts, Infinito is the priority. The third project (Groundwork) overlaps deliberately with Infinito Sprint 01 because its output _is_ Infinito's infrastructure — it ships directly. No project runs so long that it delays Infinito.
**Law 4: Knowledge Has No Grade** Juniors can surface architectural bugs. Seniors can ask juniors basic questions and mean it. The person closest to a problem — regardless of seniority — owns the solution. Seniors are not oracle machines. They are people with more context. That context gets shared, not hoarded.
### The Learning Loop (applied to every task)

```css
┌─────────────────────────────────────────────────────────────┐
│                   THE INFINITO LEARNING LOOP                 │
│                                                              │
│    Pick a task  →  Try to build it  →  Hit a wall           │
│                                             │                │
│    ←─────────────────────────────── Why did this fail?      │
│    │                                                         │
│    Read the relevant section in the arch doc                │
│    │                                                         │
│    Understand the concept (not just the fix)                │
│    │                                                         │
│    Implement correctly  →  Write a 3-line "why" comment      │
│    │                                                         │
│    Teach it in the next standup or knowledge dump            │
└─────────────────────────────────────────────────────────────┘
```

This loop is the operating unit. Everything else in this document supports it.
* * *
## 2\. TEAM ROLE MAP
### Permanent Roles (Not Titles — Functions)

| Person | Role | Primary Ownership |
| ---| ---| --- |
| Senior Backend A | Architect | Schema design, module boundaries, transaction patterns, security |
| Senior Backend B | Systems Engineer | BullMQ, Redis, WebSocket, payment engine, infra |
| Senior Frontend | Interface Lead | Next.js architecture, design system, component contracts |
| Junior Backend A | Backend Builder A | Auth module + Users module |
| Junior Backend B | Backend Builder B | Events + Teams + Registrations |
| Junior Frontend A | Frontend Builder A | Public pages + SSG/ISR pages |
| Junior Frontend B | Frontend Builder B | Dashboard + Admin portal |

### How Pairing Works
Every task has an **Owner** and a **Shadow.**
*   **Owner** writes the code, makes design decisions, opens the PR.
*   **Shadow** is present during implementation, reviews the PR, and must be able to explain what was built in the next standup.
Pairing rotation across phases:

```sql
Phase 1 (Vault): Junior-junior pairs per track (BE pair, FE pair). Seniors architect + review.
Phase 1 (Arena): Full team, cross-functional pairing. Every junior is shadowed by a senior at least twice.
Phase 2 (Infinito sprints): Junior-senior pairs per module. Seniors mentor, juniors own.
Phase 3 (Ship): Full team, shared ownership, no pairing — everyone fixes whatever is broken.
```

### Cross-functional Connectors
Two people serve as the interface between backend and frontend throughout:
*   **Senior Backend A ↔ Senior Frontend**: API contract owners. Every endpoint the frontend touches goes through their alignment first. They run the Day 1 API contract session for Arena.
*   **Junior Backend B ↔ Junior Frontend A**: Integration owners for the registration + events surface. If registration breaks on the frontend, they debug it together, not separately.
* * *
## 3\. THE PHASE PLAN

```sql
TODAY ──────────── AUG 1ST WEEK ──────────── SEPT END ──────── OCT 2ND WEEK
  │                      │                       │                    │
  │  PHASE 1: IGNITION   │   PHASE 2: BUILD      │  PHASE 3: SHIP     │
  │  (Vacation)          │   (College semester)  │  (Final 2 weeks)   │
  │                      │                       │                    │
  │  Vault  → Arena      │   Infinito sprints    │  Load test         │
  │  (Projects 01+02)    │   + Groundwork        │  Harden            │
  │                      │   overlapping         │  Deploy            │
  │  ~4 weeks            │   ~7 weeks            │  Run the fest      │
  │  High bandwidth      │   3hr/day max         │  Maximum focus     │
  │  Full-team builds    │   Module delivery     │  No new features   │
```

* * *
### Phase 1: IGNITION (Vacation — Now to ~Aug 1)
**Goal:** The entire team can understand and explain the Infinito architecture. Every engineer has built a system that exercises the same patterns Infinito uses. No one touches the real codebase cold.
**How it works:**

```erlang
Weeks 1–2: Project 01 — VAULT
  Backend track (Senior Backend A + B + Junior Backend A + B)
  Frontend track (Senior Frontend + Junior Frontend A + B)
  Both tracks work in parallel. Integration on Day 8.
  End of Week 2: integration tests pass, project demo'd to full team.

Weeks 3–4: Project 02 — ARENA
  Full team, all tracks simultaneously.
  Day 1: API contract session (90 min, non-negotiable).
  Day 6: Integration sync.
  End of Week 4: integration tests pass, Architecture Contract quiz.

Week 5: Transition
  Seniors: Scaffold Infinito monorepo (this IS Groundwork Deliverable 1).
  Juniors: Stretch goals from Vault/Arena, write ADRs for what they built.
  Full team: Architecture Contract oral quiz — all 10 questions, no docs.
  Goal: Docker Compose runs, /health returns 200, Prisma schema migrated.
  This week produces Infinito M0.
```

**Phase 1 is complete when:** Every engineer can answer all 10 Architectural Contract questions without looking at any document. Not because they memorized them — because they built the systems the questions are about.
* * *
### Phase 2: BUILD SPRINT (College starts — Aug to Sept end)
**Goal:** Deliver all P0 and P1 features. Groundwork (Project 03) runs alongside Sprint 01–02 as the infrastructure foundation.
**The hard constraint:** No individual works more than 3 focused hours per day on Infinito during college. 3 focused hours beats 7 distracted ones. Burnout during semester is the #1 risk to on-time delivery. This is not a suggestion.
**How Groundwork overlaps:**

```java
College Week 1–2 (Infinito Sprint 01-02 Foundation):
  Seniors drive Groundwork deliverables 2–4 (CI/CD, monitoring, load test infra)
  Juniors validate Groundwork (run the pipeline, trigger an alert, run a k6 test)
  Simultaneously: Infinito module stubs + Prisma schema merged to main
  By end of Week 2: CI/CD is live, Sentry is wired, k6 scripts exist
  This produces Infinito M0 (hardened) and M-infra (new milestone)
```

After Week 2, Groundwork is complete. All subsequent sprints are Infinito feature delivery.
* * *
### Phase 3: SHIP (October — final 2 weeks)
**Goal:** Load test. Harden. Deploy. Document. Run the fest.
**Feature freeze on Day 1 of Phase 3.** No exceptions. The only changes allowed are:
*   Bug fixes with a reproduction case
*   Configuration changes (env vars, rate limits)
*   Runbook updates
**Week before fest:** Staging dry run. Every operational workflow must be executed by a non-engineer (a volunteer, a manager from the fest team). If they can't figure out the admin dashboard without help, the UX is broken — fix it.
* * *
## 4\. SKILL ROADMAP
### What Each Person Needs Before They Can Build Their Infinito Module

```haskell
EVERY ENGINEER (Required before Infinito Sprint 01):
  ✓ TypeScript: generics, decorators, async/await patterns (from Vault)
  ✓ NestJS module system: controllers, services, guards, pipes (from Vault)
  ✓ Prisma: schema, migrations, relations, transactions (from Vault)
  ✓ Docker Compose: run the full stack locally (from Groundwork Week 5)
  ✓ Git workflow: branching, PR, review (enforced from Day 1 of Vault)

JUNIOR BACKENDS (gaps filled during Vault + Arena):
  ✓ Auth: JWT structure, bcrypt hashing, refresh rotation (Vault)
  ✓ RBAC: guards, decorators, role escalation workflow (Arena)
  ✓ Validation: class-validator, ValidationPipe, whitelist mode (Vault)
  ✓ Error handling: GlobalExceptionFilter, standard response envelope (Vault)
  ✓ BullMQ basics: queue producer in service, job consumer in worker (Vault)

JUNIOR FRONTENDS (gaps filled during Vault + Arena):
  ✓ Next.js: App Router, Server vs Client components, ISR (Vault + Arena)
  ✓ TanStack Query: useQuery, useMutation, staleTime, invalidation (Vault)
  ✓ Zustand: client-only state, no server state (Vault)
  ✓ Component patterns: skeleton loaders, error boundaries, optimistic UI (Vault)
  ✓ WebSocket client: socket.io-client, reconnect, room join (Arena)
  ✓ Mobile-first: bottom nav, touch targets, 44px minimum (Vault)

SENIOR BACKENDS (gaps filled during Arena + Groundwork):
  ✓ BullMQ: full producer/worker/retry/DLQ + inter-queue chaining (Vault)
  ✓ Redis Pub/Sub for WebSocket scaling (Arena — proven across two processes)
  ✓ Structured logging: Pino + AsyncLocalStorage request ID (Arena)
  ✓ k6 load testing: script design, result analysis, threshold assertions (Groundwork)
  ✓ GitHub Actions: parallel jobs, service containers, deployment (Groundwork)

SENIOR FRONTEND (gaps filled during Arena + Groundwork):
  ✓ SSG/ISR/CSR decision matrix (Vault + Arena)
  ✓ WebSocket client resilience: reconnect + room rejoin + polling fallback (Arena)
  ✓ Design system: Tailwind tokens, CSS vars, component contracts (Vault)
  ✓ Sentry + source maps for Next.js (Groundwork)
```

### Who Learns What From Whom

| Concept | Learner | How (Not "who teaches" — how the learning happens) |
| ---| ---| --- |
| Prisma schema design | Junior Backend A | Gets it wrong in Vault; Senior Backend A's PR review explains why |
| JWT auth end-to-end | Junior Backend B | Builds it from scratch in Vault — owns it, not copied |
| BullMQ queue wiring | Junior Backend A | Shadows Senior Backend B during Vault queue setup |
| Next.js App Router | Junior Frontend A | Builds Vault public pages — ISR revalidation breaks once, lesson permanent |
| TanStack Query | Junior Frontend B | Builds Vault dashboard; stale data bug teaches cache invalidation |
| WebSocket client | Junior Frontend A | Builds Arena live score feed — reconnect bug teaches resilience |
| RBAC guard design | Junior Backend B | Builds Arena role escalation — reads the guard code they wrote when it blocks the wrong user |
| Redis Pub/Sub | Senior Backend B | Proves it in Arena: two processes, one score update, two clients. Builds the mental model. |
| Structured logging | Senior Backend A | Implements in Arena; searches for a bug using requestId — clicks. |
| k6 load testing | Full team | Runs Groundwork scripts; sees a number above the threshold — that's the lesson. |

* * *
## 5\. SPRINT STRUCTURE
### Phase 1: Project Sprints (Vacation)
These are not "mini-sprints." Each project is a 2-week build with a real deliverable.

```sql
PROJECT SPRINT 01 — VAULT (Weeks 1–2)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Day 1–2:   Schema design session (full backend team, 2 hours)
           Draft API surface (Senior Backend A + Senior Frontend, 1.5 hours)
           Backend: NestJS scaffold + Prisma migration
           Frontend: Next.js scaffold + design tokens

Day 3–5:   Backend track: AuthModule + EventsModule + GroupsModule
           Frontend track: Landing page + events list + auth pages
           Both tracks: against mock / Prisma seed data (no integration yet)

Day 6:     Integration day — backend and frontend connect for first time
           Any mismatch between contract and implementation resolved today

Day 7–9:   Backend: TicketsModule + PaymentsModule + BullMQ workers + Redis cache
           Frontend: Dashboard + QR display + scanner + admin portal

Day 10:    Integration tests written and run
           First k6 test: 50 concurrent purchases (expect some failures — that's the lesson)

Day 11–12: Fix what the integration tests broke
           Stretch goals for engineers who are ahead

End: Full team demo — walk through the complete flow:
  Register → create group → purchase ticket → webhook fires → QR generated → scan QR
  This must work. If it doesn't, the project isn't done.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

PROJECT SPRINT 02 — ARENA (Weeks 3–4)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Day 1:     API contract session (full team, 90 min, non-negotiable)
           Contract is frozen for 5 days after this session
           Schema design session (Senior Backend A, 1.5 hours, juniors present)
           Backend + Frontend begin parallel tracks against the contract

Day 2–5:   Backend: AuthModule (reuse Vault's, extend for session list)
                    TournamentsModule + MatchesModule + RolesModule
           Frontend: Public tournament pages + live bracket viewer stub

Day 6:     API contract validation — is the contract still accurate?
           30-minute sync: frontend tests against real backend for first time

Day 7–9:   Backend: WebSocket gateway + Redis Pub/Sub + BullMQ (leaderboard-queue)
                    Structured logging (Pino + AsyncLocalStorage)
                    Role escalation workflow
           Frontend: Live score feed + scorekeeper panel + admin role request UI

Day 10:    Prove Redis Pub/Sub works: run two NestJS instances, send a score update,
           verify both clients receive it. If this doesn't work, it's not done.

Day 11–12: Integration tests. Architecture Contract quiz (oral, all 10 questions).
           ADR drafts: one per junior, one per senior, covering the key decisions made.

End: Full team demo — walk through:
  Admin creates tournament → scorekeeper gets role → match goes LIVE →
  score updated → WebSocket fires to 3 browser tabs simultaneously →
  leaderboard recomputes → announcement broadcast
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

TRANSITION WEEK — INFINITO SCAFFOLD (Week 5)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Senior Backend A + B: Scaffold the Infinito monorepo (this is Groundwork Deliverable 1)
                      Full Prisma schema from architecture doc, migrated and seeded
                      Docker Compose with all services running
Junior Backends:      Stretch goals from Vault/Arena (waitlist, reconciliation endpoint)
                      Write ADR drafts for schema decisions they made
Junior Frontends:     Port design tokens from Vault/Arena to Infinito's design system
                      Write component contracts for the 5 most complex Infinito components
Senior Frontend:      Set up Infinito's Next.js App Router with all route groups
                      Primitive UI component library (Button, Input, Badge, Skeleton)

Gate: Docker Compose up → /health returns 200. Everyone on the team runs it.
      This is Infinito M0.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

* * *
### Phase 2: Infinito Feature Sprints (College Semester)
**Each sprint = 1 week. Every sprint has:**
*   3 deliverables (backend + frontend + integration test for that feature)
*   1 demo (Friday, 30 min — no slides, live system only)
*   1 PR review session (Tuesday, 45 min)
*   Daily async standup (written, Slack/Discord, max 3 bullets each)
**The 3-hour daily cap is a hard constraint.** It is not aspirational. If someone is regularly working 5+ hours on Infinito during college, they will burn out before Sprint 07. The work must fit in 3 focused hours, which means the scope of each sprint must be right-sized.

```sql
SPRINT 01 — Weeks 1–2 of college: Foundation + Groundwork
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
BE:   AuthModule (built in Vault — port and adapt to Infinito schema)
BE:   ConfigModule with Joi validation, global exception filter
FE:   Landing page (SSG), layout components, Tailwind tokens
Infra: Groundwork deliverables 2–4 (CI/CD, Sentry, health check, k6 scripts)
       Seniors drive this; juniors validate (run the pipeline, trigger Sentry alert)

Integration: Pipeline goes green on a real PR. /health returns 200 with all checks.
Demo: CI/CD pipeline demo — introduce a type error, watch it fail. Fix it. Watch it pass.

Gate to Sprint 02: CI pipeline is green. Sentry captures errors. Health check works.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

SPRINT 02 — Week 3: Events + Teams
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
BE: EventsModule (CRUD, open/close toggle, Redis cache, ISR invalidation)
BE: TeamsModule (create, invite code join, roster, remove member)
FE: Events listing page (ISR), Event detail page, Team creation flow
Integration: Admin creates event → user creates team → invite code → second user joins
Demo: End-to-end on live data. Admin opens registration; user forms team.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

SPRINT 03 — Week 4: Registration Engine
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
BE: RegistrationModule — full engine (validation, capacity, anti-duplicate, prisma.$transaction())
BE: PaymentsModule — Razorpay order creation, webhook handler, payment-queue worker
FE: Registration flow (events → team → payment), Razorpay modal, confirmation screen
FE: My Registrations page
Integration: Full registration → Razorpay test mode → confirmation email → QR preview
Demo: Live registration with test Razorpay payment. Confirmation email arrives.

Note: This sprint is the most critical. If it slips, all subsequent sprints are at risk.
      Senior Backend A owns the transaction engine. No exceptions.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

SPRINT 04 — Week 5: QR Identity System
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
BE: IdentityModule — QR generation (credential-queue), scan API, scan logging
BE: WebSocket gateway for user-specific notifications (registration confirmed)
FE: QR display page (full-screen, brightness, download)
FE: Volunteer scanner interface (camera, offline-capable, scan buffer)
Integration: Registration confirmed → QR generated → email with PDF → volunteer scans QR
Demo: Volunteer scans QR on a phone with Wi-Fi off. Info shows. Scan logs when online.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

SPRINT 05 — Week 6: Live Operations Layer
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
BE: MatchesModule (scheduling, bracket), LeaderboardModule, AnnouncementsModule
BE: Real-time score updates via WebSocket (Redis Pub/Sub pattern from Arena)
FE: Leaderboard page, schedule, live score ticker, announcements feed
Integration: Admin updates score → WebSocket → 3 browser tabs update in < 1s
Demo: Live score update demo with 3 phones and 2 laptops in the room simultaneously.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

SPRINT 06 — Week 7: Admin Portal + CA System
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
BE: Admin analytics, CSV export, payment reconciliation endpoint
BE: CA referral tracking and dashboard
BE: AccommodationModule
FE: Admin dashboard (registration counts, user management, event toggle, real-time via WS)
FE: CA dashboard, Accommodation management UI
Integration: Admin toggles registration open → event list cache invalidated → frontend reflects in < 2s
Demo: Full admin workflow: open registration, view incoming registrations live, close it.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

SPRINT 07 — Week 8: Hardening
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ALL: Run full k6 load test suite (3 scripts from Groundwork)
     Gate: registration-burst.js passes at 500 VUs, < 1% error
ALL: OWASP checklist audit (Senior Backend A owns, everyone reviews)
ALL: Full E2E test suite (Playwright — 10 critical user journeys)
ALL: Runbook v2 — update with everything learned during Sprint 01–06

Demo: Load test results presented. If registration-burst fails, this sprint extends.
      This sprint does not end until the load test passes. Non-negotiable.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

SPRINT 08 — Week 9 (October): Pre-Launch
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
ALL: Staging environment live with production-equivalent config
ALL: Monitoring alerts configured and tested (all 5 alerts from Groundwork)
ALL: Admin training session (fest coordinator + volunteer leads, not just engineers)
ALL: Staging dry run — simulate the full registration window opening scenario

Demo: Staging dry run with real fest team members using the system for the first time.
      Any UX failure found here gets fixed before production. This is the real feedback.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

SPRINT 09 — Week 10 (October): LAUNCH
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Day 1:   Feature freeze. Production deploy. DNS switch.
Day 2–3: Monitor. Bugs only. No new features. Senior on-call rotation.
Day 4+:  Registration window opens. Watch the dashboard.
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

* * *
## 6\. KNOWLEDGE TRANSFER MECHANISMS
### 1\. The "Why" Comment Rule
Every non-trivial architectural decision in the codebase gets a `// WHY:` comment above it. Not what the code does — _why it was designed this way._

```typescript
// WHY: We verify the webhook signature BEFORE touching the database.
// If verification fails, we return early. This prevents any DB write
// from a spoofed Razorpay request. Signature check is O(1); DB write is not.
verifyWebhookSignature(signature: string, body: Buffer): void { ... }

// WHY: This check uses prisma.$transaction() so that if the Razorpay order
// creation fails (step 5), the registration record is never created.
// Without this, we'd have orphaned registrations with no payment record.
async initiateRegistration(dto: CreateRegistrationDto, userId: string) {
  return this.prisma.$transaction(async (tx) => { ... });
}
```

These comments are searchable architecture documentation living inside the codebase. They are also the fastest way to onboard a new engineer in 2K27.
* * *
### 2\. Architecture Decision Records (ADRs)
Every significant technical decision gets a 1-page ADR file in `/docs/decisions/`:

```yaml
ADR-001: Why PostgreSQL over MongoDB
ADR-002: Why Modular Monolith over Microservices
ADR-003: Why BullMQ over raw setTimeout for email sending
ADR-004: Why separate QR signing secret from JWT auth secret
ADR-005: Why Redis Pub/Sub for WebSocket scaling
ADR-006: Why Prisma over TypeORM
ADR-007: Why Next.js App Router over Pages Router
```

Each ADR: **Context → Decision → Consequences → Alternatives Considered.**
**Who writes them:** Juniors write the first draft. Seniors correct it. The act of writing it is the learning — you cannot write the "Alternatives Considered" section without understanding why those alternatives are worse.
**When they're written:** During the transition week (vacation Week 5) for project-level decisions. During the sprint they're relevant for Infinito-specific decisions.
* * *
### 3\. The Friday Knowledge Dump (Async)
Every Friday, each person posts a single 3-bullet comment in the `#weekly-learning` channel:

```yaml
What I built this week:         [one line]
What broke and why it broke:    [one line — the interesting part]
What I'd do differently:        [one line]
```

No minimums on insight quality. The goal is the habit of articulating learning, not performing it. If someone posts "nothing broke" three weeks in a row, that's a signal they're not taking on challenging work.
* * *
### 4\. The Architecture Contract Quiz
Once during vacation (end of Week 4) and once at the start of college (Sprint 01), the full team runs the Architecture Contract quiz — any team member can be asked any of the 10 questions from the learning roadmap by anyone else on the team.
This is calibration, not evaluation. If three people cannot answer the same question, that is a one-session gap to close, not a failing grade.
* * *
### 5\. PR Review as a Teaching Tool
PRs are never rubber-stamped. Every review comment is one of three types:
*   **`[MUST]`** — This changes before merge. One sentence explanation.
*   **`[SHOULD]`** — This would be better changed. Optional but here's why.
*   **`[LEARN]`** — This is correct, but here is the deeper concept behind it.
`[LEARN]` comments are the most valuable output of any PR review. They are not blockers — they are gifts. An engineer who receives 10 `[LEARN]` comments over a project is getting a senior engineer's knowledge base transferred directly into their context.
**SLA on reviews:** 24 hours. If a senior is unavailable, the other senior covers. No PR waits more than 24 hours for a first review during Phase 2.
* * *
### 6\. The Post-Incident Paragraph
Every time something breaks in staging — a failing test, a botched migration, a load test regression — the person who fixed it writes one paragraph in the runbook:

```css
[Date] — [What broke] — [What caused it] — [How it was fixed] — [How to prevent it]
```

By launch day, this section of the runbook should have at least 8 entries. If it has fewer, the team didn't break enough things in staging (which means they'll break them in production).
* * *
## 7\. THE GAMIFICATION SYSTEM — INFINITO XP
_The goal is to make the process feel like a quest, not a grind._
### The XP System
XP is tracked publicly on a shared Notion board.

| Action | XP |
| ---| --- |
| Open and merge a PR | +20 XP |
| Write an ADR (first draft, accepted by senior) | +40 XP |
| Find and fix a bug before it reaches staging | +30 XP |
| Write a test that catches a real concurrency bug | +60 XP |
| Teach a concept in standup that others didn't know | +20 XP |
| Correctly answer an Architecture Contract question | +15 XP |
| Complete a project (Vault or Arena) | +100 XP |
| Pass a load test gate milestone | +80 XP |
| Write a `[LEARN]` PR comment referenced by someone later | +20 XP |
| Post a Friday Knowledge Dump | +10 XP |
| Write a runbook section or post-incident paragraph | +25 XP |
| Catch a security issue (injection, missing auth guard, etc.) | +50 XP |

### The Titles

```yaml
0–99 XP     → Initiate
100–299 XP  → Engineer
300–599 XP  → Builder
600–999 XP  → Architect
1000+ XP    → Infinito Veteran
```

### The Team Quests
Beyond individual XP, the team has shared quests. Completing a quest gives everyone bonus XP.

```sql
QUEST: "First Blood"
  Condition: First PR merged to the main Infinito branch.
  Reward: +50 XP to author, +15 XP to reviewer.

QUEST: "The Vault Cleared"
  Condition: Vault integration tests pass — all 8 scenarios green.
  Reward: +80 XP to everyone.

QUEST: "Two Nodes, One Truth"
  Condition: Arena proves Redis Pub/Sub — message sent to instance A,
             received by client on instance B.
  Reward: +100 XP to Senior Backend B + whoever verified it.

QUEST: "Show Me the Money"
  Condition: Infinito registration → Razorpay test → confirmation email → QR generated.
             Full end-to-end, real payment gateway, production code.
  Reward: +150 XP to everyone. This is the big one.

QUEST: "Ghost Protocol"
  Condition: Volunteer scans a QR on a phone with Wi-Fi off.
             Info displays. Scan logs when reconnected.
  Reward: +100 XP to identity module owners.

QUEST: "The Flood"
  Condition: k6 registration-burst.js passes — 500 VUs, < 1% error rate,
             zero duplicate registrations in the database.
  Reward: +200 XP to everyone. Maximum flex.

QUEST: "Launch Day"
  Condition: Production deploys. First real registration confirmed.
             Someone from a real college registers for a real event.
  Reward: +500 XP to everyone. You shipped.
```

### Architecture Battles (Monthly, Optional)
A 30-minute event where a real Infinito design problem is presented and two proposed solutions are debated. The rest of the team votes on the better approach with written justification. No wrong answers. Winner gets +40 XP. The goal is the argument, not the verdict.
Example battle prompts from the Infinito build:
*   "Should the announcement system use WebSocket or polling? Defend one."
*   "Should we implement the waitlist now or after launch? What's the cost of each decision?"
*   "Should the leaderboard be computed on demand or materialized? At what scale does the answer change?"
* * *
## 8\. DELIVERABLES & MILESTONES
### Hard Milestones

| Milestone | Phase | Definition of Done |
| ---| ---| --- |
| M0: Stack runs locally | End of Vacation Week 5 | `docker-compose up` works for all 7 members. `/health` returns `{ status: 'healthy', db: true, redis: true }`. Prisma schema migrated. |
| M-vault: Vault complete | End of Vacation Week 2 | All 8 integration tests pass. Full demo flow completes without manual intervention. |
| M-arena: Arena complete | End of Vacation Week 4 | All 9 integration tests pass. Redis Pub/Sub proven across two processes. Architecture Contract quiz passed. |
| M-infra: Infrastructure live | End of Sprint 01 | CI/CD pipeline green on a real PR. Sentry captures errors. Health check endpoint wired. k6 scripts runnable. |
| M1: Auth end-to-end | Sprint 01 | Register → verify email → login → dashboard → logout on mobile. Google OAuth works. |
| M2: Registration engine | Sprint 03 | Full flow: event → team → Razorpay test → confirmation email → QR. Zero duplicates under concurrent load. |
| M3: QR identity | Sprint 04 | Volunteer scans QR without internet. Info shown. Scan logged on reconnect. |
| M4: Live operations | Sprint 05 | Score update → WebSocket → 3 devices update in < 1s. Leaderboard recomputes. |
| M5: Admin portal | Sprint 06 | Admin can manage all entities. CSV export. Payment reconciliation. Live registration count. |
| M6: Load test pass | Sprint 07 | 500 concurrent users, < 1% error, zero duplicate registrations. p99 < 1500ms. |
| M7: Staging live | Sprint 08 | Production-equivalent staging running. Fest team has used it. Runbook v2 complete. |
| M8: Launch | Sprint 09 | Production deployed. DNS switched. First real registration confirmed. |

### P0 Feature Checklist (Must ship)
*   \[ \] User auth (register, login, Google OAuth, email verify)
*   \[ \] Role management + RBAC (7 roles, approval workflow)
*   \[ \] Dynamic event CRUD (admin-only, zero code change per sport)
*   \[ \] Team creation + join via invite code
*   \[ \] Registration engine (capacity, duplicate prevention, team size validation)
*   \[ \] Razorpay payment (order creation + webhook verification + idempotency)
*   \[ \] QR identity generation (post-payment, BullMQ-backed)
*   \[ \] Email confirmations (BullMQ-backed, never synchronous)
*   \[ \] Admin dashboard (registration counts, user management, event toggle)
*   \[ \] Mobile-responsive frontend (80%+ traffic is mobile)
### P1 Feature Checklist (Required before fest)
*   \[ \] QR scan validation (volunteer-facing, offline-capable)
*   \[ \] Match scheduling + bracket creation
*   \[ \] Live score updates (WebSocket + Redis Pub/Sub)
*   \[ \] Announcement system (role-filtered, WS-broadcast)
*   \[ \] Leaderboard (auto-computed from match results)
*   \[ \] CA referral dashboard
*   \[ \] Payment reconciliation tools
*   \[ \] Accommodation management
* * *
## 9\. RISK ANALYSIS & MITIGATION
### Risk Matrix

| Risk | Probability | Impact | Mitigation |
| ---| ---| ---| --- |
| Tech unfamiliarity slows Sprint 03 (registration engine) | Medium | High | Vault pre-built the identical system. Engineers who built Vault's ticket engine own Infinito's registration engine. |
| Senior bottleneck on PR reviews | High | Medium | 24-hour SLA enforced. If unavailable, the other senior covers. Juniors can unblock each other on `[SHOULD]` items — only `[MUST]` needs senior sign-off. |
| Burnout during college semester | Medium | High | Hard 3hr/day cap. No exceptions. If work isn't fitting, the sprint scope is wrong — fix the scope. |
| Payment integration breaks at registration window | Medium | Critical | Test mode runs from Sprint 03. Reconciliation endpoint built in Sprint 06. Runbook covers payment failures step-by-step. DLQ alert fires before anyone notices manually. |
| WebSocket doesn't scale (single server assumption) | Low | Medium | Redis Pub/Sub wired from Arena. Proven across two processes. Applied to Infinito from Sprint 05. This is not discovered on fest day. |
| Schema change required mid-Phase 2 | Medium | Medium | Schema is reviewed in Transition Week (Week 5 of vacation). All additions require ADR + migration review. No ad-hoc column additions during sprint crunch. |
| Junior disappears mid-build (college, life) | Low | Medium | Every module has Owner + Shadow. Shadow can take over. Runbook and ADRs mean context is not in one person's head. |
| Razorpay webhook delivery failures | Low | Critical | Idempotent processing (webhookVerified flag). DLQ alert fires immediately. Reconciliation endpoint allows manual re-trigger. Documented in runbook. |
| Load test fails in Sprint 07 | Low | High | k6 scripts exist from Sprint 01. Run them from Sprint 03 onward as a regression check. Sprint 07 is not the first time anyone runs them. |
| Staging dry run reveals UX problems | Medium | Medium | This is the point of the dry run. Finding UX failures in Sprint 08 is success. Finding them during the fest is failure. |

### The "3 AM Scenarios" — Answers Written Before Fest Day
**Scenario: Registration confirmation emails stop sending.** Look at: Bull-Board → email-queue dead-letter. Check: Nodemailer config (is SMTP up?). Check: Redis health (`/health` endpoint). Fix: Restart email worker. Note: Emails are queued, not lost. They will send when worker restarts.
**Scenario: QR scanner doesn't work at the venue (no internet).** Not a problem. QR payloads are signed JWTs. The scanner app verifies the signature client-side. No network needed. Scans buffer in memory / localStorage and sync when online. The exact scenario was tested in M3.
**Scenario: Razorpay payment succeeds but registration isn't confirmed.** Look at: `transactions` table where `webhookVerified = false` and `status = INITIATED` older than 5 minutes. Fix: `POST /admin/reconcile` endpoint re-triggers payment verification for those records. Registration confirms within seconds.
**Scenario: API is slow (p99 > 2s) during registration burst.** Check in order: (1) Redis cache hit rate — if low, cache is cold or invalidated incorrectly. (2) PostgreSQL connection pool — PgBouncer stats. (3) BullMQ queue depth — if > 200, workers are behind, restart them. (4) Slow query log — `pg_stat_statements` shows top offenders.
**Scenario: WebSocket not delivering score updates.** Check in order: (1) Redis pub/sub — is `redis.publish` being called? Check structured logs. (2) NestJS Gateway — are clients actually connected? Bull-Board won't show this; check gateway logs. (3) Restart WebSocket server — clients reconnect automatically (reconnect logic built in Arena). Updates resume.
* * *
## 10\. TOOL ECOSYSTEM
### Why Each Tool Exists

| Tool | Layer | Why This Tool |
| ---| ---| --- |
| GitHub | Collaboration | PR-based workflow forces review and communication. The entire team's work converges here. |
| Linear | Project management | Sprint boards, issue tracking, milestone tracking — without Jira's complexity. |
| Discord | Communication | Dedicated channels per module (`#backend-auth`, `#backend-payments`, `#frontend-dashboard`). Standup in `#daily`. |
| Notion | Documentation + XP board | ADRs, runbook, architecture notes, XP tracker. Searchable, linkable. |
| Figma | Design | Component library, wireframes, mobile flows. Senior Frontend owns this. Juniors reference it before building. |
| Docker Desktop | Local dev | Every engineer runs the same stack. "It works on my machine" is eliminated from day one. |
| TablePlus / Beekeeper Studio | DB inspection | Visual Postgres client. Far faster than `psql` for understanding what's in the database during a debug session. |
| Hoppscotch | API testing | Team-shared API collections. Test endpoints manually before integration. Shared collections eliminate "what's the request shape?" questions. |
| Bull-Board | Queue monitoring | Visual BullMQ dashboard. See job counts, failed jobs, DLQ depth. Non-negotiable for debugging async issues. |
| k6 | Load testing | Scripted load tests. 50 lines of JS = 500 concurrent users. Run from Sprint 03. Groundwork scripts are the baseline. |
| Sentry | Error tracking | Catches errors in production before users report them. Frontend + backend. Source maps required — raw stack traces are useless. |
| Better Uptime | Uptime monitoring | Pings `/health` every 60s. Alerts to Slack within 2 minutes of downtime. |
| GitHub Actions | CI/CD | Built in Groundwork. Lint → type-check → test → deploy. Every PR is validated. No manual deployments after Sprint 01. |
| Excalidraw | Architecture diagrams | API contract sessions and architecture battles happen here. Free, real-time collaborative. |
| Cursor / Windsurf | AI-assisted coding | Use for boilerplate and debugging. Never for architecture decisions. Read every output before committing it. |
| Railway / DigitalOcean | Hosting | Staging + production. Same config, different data. Staging is provisioned from Sprint 01. |
| Upstash | Managed Redis | Free tier covers Infinito's scale. No Redis server to manage or patch. |
| Supabase | Managed PostgreSQL | Free tier + visual table editor + automatic backups. Upgrade to Pro if connection limits are hit. |
| MinIO | S3-compatible local storage | Used in local dev / Docker Compose for QR image storage. Replaced by real S3 in staging/production. |

### AI Tooling Policy
Use AI tools (Cursor, Claude, GitHub Copilot) for:
*   Boilerplate generation (DTO classes, Prisma query scaffolding, test stubs)
*   Debugging unfamiliar error messages
*   Explaining library APIs you haven't used before
*   First draft of documentation and ADRs
Do NOT use AI tools for:
*   Architecture decisions (the model doesn't know your constraints, your team, or your timeline)
*   Writing code you haven't read and cannot explain line by line
*   Skipping the PR review because "the AI already checked it"
*   Generating integration tests (tests must reflect real understanding of what could go wrong)
**The rule:** If you cannot explain every line in your PR to a teammate without referring to the AI output, you are not ready to merge.
* * *
## CLOSING NOTE — THE ACTUAL GOAL
The architecture document ends with this line:
> _"The goal is not a beautiful codebase. The goal is a fest that runs without a hitch."_
This strategy document adds one thing to that:
**The goal is also a team that knows** **_why_** **the fest ran without a hitch.**
In October, when 1,200+ athletes from 55+ colleges are checking in with QR codes, registering teams, and watching live scores update in real time — you want to be the team that built the systems understanding _why_ every decision was made. Not because it looks good. Because understanding it means you can fix it when something goes wrong at 11 PM on fest day.
Vault and Arena were not practice. They were deliberate rehearsals of the exact failure modes Infinito will face. The payment idempotency bug you hit in Vault at 10 PM on Day 10? That is the exact bug that would have taken down registrations during the peak window. You found it in a project that doesn't matter. That is the point.
Build with that weight in mind.
* * *
_Document version: 2.0 · Infinito 2K26 Engineering Academy · May 2026Companion documents: Architecture Roadmap v1.0 · Learning Roadmap v2.0_