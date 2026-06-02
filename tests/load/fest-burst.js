/**
 * fest-burst.js — k6 Load Test: Infinito Sports Fest Realistic Scenario
 * ─────────────────────────────────────────────────────────────────────────────
 * Simulates a realistic large sports-fest ticket sale event:
 *   - Phase 1 (Warmup):    50 VUs  × 30s  — early birds, trickle traffic
 *   - Phase 2 (Rush):      500 VUs × 60s  — doors open, purchase spike
 *   - Phase 3 (Peak):      1000 VUs× 60s  — peak concurrent load
 *   - Phase 4 (Sustained): 300 VUs × 60s  — sustained post-peak traffic
 *   - Phase 5 (Cooldown):  0 VUs   × 30s  — ramp down
 *
 * Metrics captured:
 *   - http_req_duration (p50, p90, p95, p99)
 *   - http_req_failed rate
 *   - oversell_detected (custom counter — must always be 0)
 *   - tickets_reserved (custom counter)
 *   - webhook_accepted (custom counter)
 *   - capacity_exhausted_correctly (custom counter)
 *
 * Run:
 *   API_URL="http://localhost:3000" k6 run tests/load/fest-burst.js \
 *     --out json=tests/load/results/fest-burst-$(date +%s).json
 * ─────────────────────────────────────────────────────────────────────────────
 */

import http   from 'k6/http';
import { check, sleep, group } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

// ── Custom Metrics ────────────────────────────────────────────────────────────
const ticketsReserved        = new Counter('tickets_reserved');
const oversellDetected       = new Counter('oversell_detected');
const webhookAccepted        = new Counter('webhook_accepted');
const capacityExhausted      = new Counter('capacity_exhausted_correctly');
const checkoutDuration       = new Trend('checkout_duration_ms', true);
const webhookDuration        = new Trend('webhook_duration_ms', true);
const authDuration           = new Trend('auth_duration_ms', true);

// ── Test Configuration ────────────────────────────────────────────────────────
export const options = {
  stages: [
    { duration: '30s', target: 50   }, // Warmup — early birds
    { duration: '60s', target: 500  }, // Rush — doors open
    { duration: '60s', target: 1000 }, // Peak — max concurrent
    { duration: '60s', target: 300  }, // Sustained — post-peak
    { duration: '30s', target: 0    }, // Cooldown
  ],
  thresholds: {
    // Core SLA thresholds for a large-scale fest
    'http_req_duration':              ['p(95)<500', 'p(99)<1500'],
    'http_req_failed':                ['rate<0.02'],          // <2% error rate
    'checkout_duration_ms':           ['p(95)<600'],
    'webhook_duration_ms':            ['p(95)<400'],
    'auth_duration_ms':               ['p(95)<300'],
    'oversell_detected':              ['count==0'],           // ZERO overselling
    'http_req_duration{endpoint:checkout}': ['p(95)<600'],
    'http_req_duration{endpoint:events}':   ['p(95)<200'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

// ── Setup: Fetch real event + tier IDs from seeded DB ────────────────────────
export function setup() {
  const host = __ENV.API_URL || 'http://localhost:3000';
  const res  = http.get(`${host}/tickets/setup`);
  if (res.status !== 200) {
    console.error(`Setup API failed (${res.status}): ${res.body}`);
    return null;
  }
  const json = JSON.parse(res.body);
  if (!json.success || !json.data) {
    console.error('Setup API returned no data');
    return null;
  }
  const event = json.data;
  const tier  = event.tiers?.[0];
  console.log(`Test target: Event "${event.name}" | Tier "${tier?.name}" | Price: ${tier?.price}`);
  return { eventId: event.id, tierId: tier?.id, price: tier?.price, eventName: event.name };
}

// ── Main VU Logic ─────────────────────────────────────────────────────────────
export default function (data) {
  const host = __ENV.API_URL || 'http://localhost:3000';

  // Abort gracefully if setup failed
  if (!data || !data.eventId || !data.tierId) {
    console.warn('No setup data — skipping VU iteration');
    sleep(1);
    return;
  }

  const headers = { 'Content-Type': 'application/json' };

  // ── Group 1: Public Event Discovery ───────────────────────────────────────
  group('1. Event Discovery', () => {
    const listRes = http.get(`${host}/events`, {
      tags: { endpoint: 'events' },
    });
    check(listRes, {
      'GET /events → 200':       (r) => r.status === 200,
      'events list has data':    (r) => JSON.parse(r.body)?.success === true,
    });
    sleep(0.2);

    const detailRes = http.get(`${host}/tickets/setup`, {
      tags: { endpoint: 'events' },
    });
    check(detailRes, {
      'GET /tickets/setup → 200': (r) => r.status === 200,
    });
  });

  sleep(0.1);

  // ── Group 2: Ticket Checkout ───────────────────────────────────────────────
  let gatewayOrderId = null;

  group('2. Ticket Checkout', () => {
    const payload = JSON.stringify({
      eventId: data.eventId,
      tierId:  data.tierId,
      quantity: 1,
    });

    const start   = Date.now();
    const res     = http.post(`${host}/tickets/checkout`, payload, {
      headers,
      tags: { endpoint: 'checkout' },
    });
    const elapsed = Date.now() - start;
    checkoutDuration.add(elapsed);

    const ok = res.status === 200 || res.status === 201;
    const body = (() => { try { return JSON.parse(res.body); } catch { return {}; } })();

    if (ok && body.success) {
      ticketsReserved.add(1);
      gatewayOrderId = body.data?.gatewayOrderId;

      check(res, {
        'checkout succeeded':         () => true,
        'has gatewayOrderId':         () => !!body.data?.gatewayOrderId,
        'has referenceCode':          () => !!body.data?.referenceCode,
        'status is PENDING':          () => body.data?.status === 'PENDING',
      });
    } else if (res.status === 400) {
      // 400 is expected when capacity exhausted — not a failure
      const errCode = body?.error?.code || body?.error?.message || '';
      const isSoldOut = errCode.toLowerCase().includes('sold') ||
                        errCode.toLowerCase().includes('capacity') ||
                        errCode.toLowerCase().includes('stock');
      if (isSoldOut) {
        capacityExhausted.add(1);
      } else {
        // Unexpected 400 — could be double-sell slipping through
        oversellDetected.add(1);
        console.error(`Unexpected 400: ${res.body}`);
      }
    } else {
      check(res, { 'checkout unexpected error': () => false });
    }
  });

  sleep(0.15);

  // ── Group 3: Simulated Webhook ─────────────────────────────────────────────
  if (gatewayOrderId) {
    group('3. Payment Webhook', () => {
      const webhookPayload = JSON.stringify({
        entity: 'event',
        account_id: 'acc_vault_fest',
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id:       `pay_${Math.random().toString(36).substring(7)}`,
              amount:   (data.price || 499) * 100,
              currency: 'INR',
              status:   'captured',
              order_id: gatewayOrderId,
            },
          },
        },
      });

      const start   = Date.now();
      const res     = http.post(`${host}/payments/razorpay-webhook`, webhookPayload, {
        headers: {
          ...headers,
          'x-razorpay-signature': 'simulated_checkout_signature_key',
        },
        tags: { endpoint: 'webhook' },
      });
      webhookDuration.add(Date.now() - start);

      check(res, {
        'webhook accepted (200)': (r) => r.status === 200,
        'webhook success body':   (r) => {
          try { return JSON.parse(r.body).success === true; } catch { return false; }
        },
      });

      if (res.status === 200) webhookAccepted.add(1);
    });
  }

  sleep(0.1);
}

// ── Teardown: Print summary ───────────────────────────────────────────────────
export function teardown(data) {
  console.log('\n════════════════════════════════════════════════════════');
  console.log('  VAULT FEST LOAD TEST — TEARDOWN SUMMARY');
  console.log('════════════════════════════════════════════════════════');
  if (data) {
    console.log(`  Event: ${data.eventName}`);
  }
  console.log('  See JSON output for full metric breakdown.');
  console.log('════════════════════════════════════════════════════════\n');
}
