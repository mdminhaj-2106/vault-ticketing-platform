export type QuestId =
  | 'Q01'
  | 'Q02'
  | 'Q03'
  | 'Q04'
  | 'Q05'
  | 'Q06'
  | 'Q07'
  | 'Q08';

export type TourId =
  | 'webhook-idempotency'
  | 'concurrency-shield'
  | 'offline-qr-verify'
  | 'purchase-pipeline';

export const QUESTS: {
  id: QuestId;
  slug: string;
  title: string;
  summary: string;
  tour?: TourId;
  prove?: string;
}[] = [
  {
    id: 'Q01',
    slug: 'Q01-auth-and-groups',
    title: 'Auth and groups',
    summary: 'Register, login, create group, join via invite token.',
    prove: 'npm run academy:quest-01',
  },
  {
    id: 'Q02',
    slug: 'Q02-purchase-to-qr',
    title: 'Purchase → QR',
    summary: 'Checkout, webhook, BullMQ confirm, credential issued.',
    tour: 'purchase-pipeline',
    prove: 'npm run academy:quest-02',
  },
  {
    id: 'Q03',
    slug: 'Q03-double-purchase',
    title: 'Double purchase',
    summary: 'Concurrency shield returns 409 on duplicate group ticket.',
    tour: 'concurrency-shield',
    prove: 'npm run academy:quest-03',
  },
  {
    id: 'Q04',
    slug: 'Q04-webhook-idempotency',
    title: 'Webhook idempotency',
    summary: 'Five identical webhooks → one queue job.',
    tour: 'webhook-idempotency',
    prove: 'npm run academy:quest-04',
  },
  {
    id: 'Q05',
    slug: 'Q05-qr-scan',
    title: 'QR scan',
    summary: 'Valid scan, tampered JWT, offline outbox sync.',
    tour: 'offline-qr-verify',
    prove: 'npm run academy:quest-05',
  },
  {
    id: 'Q06',
    slug: 'Q06-event-cache',
    title: 'Event cache',
    summary: 'Redis TTL and event open/close visibility.',
  },
  {
    id: 'Q07',
    slug: 'Q07-admin-websocket',
    title: 'Admin WebSocket',
    summary: 'Live dashboard updates on ticket.confirmed.',
  },
  {
    id: 'Q08',
    slug: 'Q08-architecture-review',
    title: 'Architecture Contract',
    summary: 'Ten oral questions before Infinito.',
  },
];

export const TOURS: {
  id: TourId;
  title: string;
  quest?: QuestId;
  steps: { file: string; line?: number; focus: string }[];
}[] = [
  {
    id: 'webhook-idempotency',
    title: 'Webhook idempotency',
    quest: 'Q04',
    steps: [
      { file: 'apps/api/src/payments/payments.controller.ts', focus: 'Raw body + signature header' },
      { file: 'apps/api/src/payments/payments.service.ts', line: 17, focus: 'verifySignature before DB' },
      { file: 'apps/api/src/payments/payments.service.ts', line: 37, focus: 'WebhookEvent idempotency gate' },
      { file: 'apps/api/src/payments/payments.service.ts', line: 55, focus: 'Enqueue confirm-ticket' },
      { file: 'apps/api/src/queues/processors/ticket.processor.ts', focus: 'Worker confirms ticket' },
    ],
  },
  {
    id: 'concurrency-shield',
    title: 'Concurrency shield',
    quest: 'Q03',
    steps: [
      { file: 'apps/api/src/checkout/checkout.service.ts', focus: 'Transaction boundary' },
      { file: 'apps/api/src/redis/redis.service.ts', focus: 'Capacity + lock' },
      { file: 'apps/api/prisma/schema.prisma', focus: 'Unique on eventId + groupId' },
    ],
  },
  {
    id: 'offline-qr-verify',
    title: 'Offline QR verify',
    quest: 'Q05',
    steps: [
      { file: 'apps/api/src/queues/processors/ticket.processor.ts', focus: 'RS256 credential' },
      { file: 'apps/api/src/config/env.config.ts', focus: 'RSA vs JWT secrets' },
      { file: 'apps/web/src/app/scanner/page.tsx', focus: 'Client verify + outbox' },
    ],
  },
  {
    id: 'purchase-pipeline',
    title: 'Purchase pipeline',
    quest: 'Q02',
    steps: [
      { file: 'apps/web/src/app/checkout/page.tsx', focus: 'Simulated webhook' },
      { file: 'apps/api/src/checkout/checkout.service.ts', focus: 'Reserve PENDING' },
      { file: 'apps/api/src/payments/payments.service.ts', focus: 'Queue on webhook' },
      { file: 'apps/api/src/arena/arena.gateway.ts', focus: 'ticket.confirmed WS' },
    ],
  },
];

export const CONTRACT_QUESTIONS: {
  n: number;
  question: string;
  hint: string;
  code: string;
  quest?: QuestId;
}[] = [
  {
    n: 1,
    question:
      'Why does the payment webhook verify signature, enqueue a job, and return 200—without confirming the ticket in the handler?',
    hint: 'O(1) verify vs expensive DB; gateway retries; worker owns confirmation.',
    code: 'apps/api/src/payments/payments.service.ts',
    quest: 'Q04',
  },
  {
    n: 2,
    question: 'Why prisma.$transaction() when creating ticket + payment record?',
    hint: 'Orphan registration if payment step fails mid-flight.',
    code: 'apps/api/src/checkout/checkout.service.ts',
    quest: 'Q03',
  },
  {
    n: 3,
    question: 'Why separate signing key for QR vs auth JWT?',
    hint: 'Compromise isolation; offline scanner verification.',
    code: 'RSA_* env vs JWT_SECRET',
    quest: 'Q05',
  },
  {
    n: 4,
    question: 'What if Redis goes down during WebSocket broadcast?',
    hint: 'Single-node works locally; multi-node needs Pub/Sub (Arena).',
    code: 'apps/api/src/arena/arena.gateway.ts',
  },
  {
    n: 5,
    question: 'Why does adding a new event need zero backend code change?',
    hint: 'Dynamic Event rows + admin CRUD.',
    code: 'apps/api/src/events/',
  },
  {
    n: 6,
    question: 'Cache TTL 5s vs 60s—when does each apply?',
    hint: 'Change frequency vs staleness tolerance.',
    code: 'apps/api/src/events/events.service.ts',
    quest: 'Q06',
  },
  {
    n: 7,
    question: 'Why Redis Pub/Sub if one server instance?',
    hint: 'Horizontal scale on fest day; Arena proves two processes.',
    code: 'Infinito Sprint 05 / Arena project',
  },
  {
    n: 8,
    question: 'What does idempotent mean for webhooks; how enforced?',
    hint: 'Same eventId twice → one side effect.',
    code: 'WebhookEvent unique id',
    quest: 'Q04',
  },
  {
    n: 9,
    question: 'Why return 200 before payment processed?',
    hint: 'Stop gateway infinite retries; async processing.',
    code: 'payments.controller.ts',
    quest: 'Q04',
  },
  {
    n: 10,
    question: 'Failure mode if confirmation email sent synchronously at peak?',
    hint: 'Timeouts, thread starvation, lost sales.',
    code: 'ticket-queue / TicketProcessor',
    quest: 'Q02',
  },
];

export function getQuestById(id: string) {
  return QUESTS.find((q) => q.id === id || q.slug === id);
}

export function getTourById(id: string) {
  return TOURS.find((t) => t.id === id);
}
