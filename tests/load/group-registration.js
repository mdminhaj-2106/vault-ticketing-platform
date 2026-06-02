/**
 * group-registration.js — k6 Load Test: Group Registration Concurrency
 * ─────────────────────────────────────────────────────────────────────────────
 * Simulates teams of students concurrently creating groups and joining
 * via invite tokens — a realistic pattern for a sports fest where friend
 * groups register together.
 *
 * Flow per VU:
 *   1. Login as buyer
 *   2. Create a group → receive inviteToken
 *   3. Immediately join that group (simulates a teammate)
 *   4. Checkout a ticket for the group
 *
 * Thresholds:
 *   - group_create_duration_ms  p(95) < 500ms
 *   - group_join_duration_ms    p(95) < 400ms
 *   - group_join_failures       count == 0
 *
 * Run:
 *   API_URL="http://localhost:3000" k6 run tests/load/group-registration.js \
 *     --out json=tests/load/results/group-registration-$(date +%s).json
 * ─────────────────────────────────────────────────────────────────────────────
 */

import http from 'k6/http';
import { check, sleep, group } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const groupCreateDuration = new Trend('group_create_duration_ms', true);
const groupJoinDuration   = new Trend('group_join_duration_ms', true);
const groupsCreated       = new Counter('groups_created');
const groupJoinFailures   = new Counter('group_join_failures');
const groupCheckouts      = new Counter('group_checkouts');

export const options = {
  stages: [
    { duration: '20s', target: 50  }, // Warmup
    { duration: '40s', target: 200 }, // Group creation surge
    { duration: '20s', target: 0   }, // Cooldown
  ],
  thresholds: {
    'http_req_duration':          ['p(95)<800'],
    'http_req_failed':            ['rate<0.05'],
    'group_create_duration_ms':   ['p(95)<500'],
    'group_join_duration_ms':     ['p(95)<400'],
    'group_join_failures':        ['count==0'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

export function setup() {
  const host   = __ENV.API_URL || 'http://localhost:3000';
  const setup  = http.get(`${host}/tickets/setup`);
  if (setup.status !== 200) return null;
  const json   = JSON.parse(setup.body);
  if (!json.success) return null;

  // Login as buyer to get token
  const loginRes = http.post(`${host}/auth/login`, JSON.stringify({
    email: 'buyer@vault.com', password: 'securepassword123',
  }), { headers: { 'Content-Type': 'application/json' } });

  const loginData = JSON.parse(loginRes.body);
  return {
    eventId:     json.data.id,
    tierId:      json.data.tiers?.[0]?.id,
    accessToken: loginData.data?.accessToken,
  };
}

export default function (data) {
  if (!data || !data.eventId || !data.accessToken) {
    sleep(1);
    return;
  }

  const host    = __ENV.API_URL || 'http://localhost:3000';
  const headers = {
    'Content-Type':  'application/json',
    'Authorization': `Bearer ${data.accessToken}`,
  };

  let inviteToken = null;

  // ── Create Group ───────────────────────────────────────────────────────────
  group('1. Create Group', () => {
    const payload = JSON.stringify({
      eventId: data.eventId,
      name:    `Team VU${__VU} Iter${__ITER}`,
    });

    const start = Date.now();
    const res   = http.post(`${__ENV.API_URL || 'http://localhost:3000'}/groups/create`, payload, { headers });
    groupCreateDuration.add(Date.now() - start);

    const body = (() => { try { return JSON.parse(res.body); } catch { return {}; } })();

    check(res, {
      'group create → 200/201':    (r) => r.status === 200 || r.status === 201,
      'inviteToken returned':       ()  => !!body.data?.inviteToken,
      'memberCount starts at 1':    ()  => body.data?.memberCount === 1,
    });

    if (body.success && body.data?.inviteToken) {
      groupsCreated.add(1);
      inviteToken = body.data.inviteToken;
    }
  });

  sleep(0.1);

  // ── Join Group (simulated teammate) ───────────────────────────────────────
  if (inviteToken) {
    group('2. Join Group', () => {
      const start = Date.now();
      const res   = http.post(`${host}/groups/join`, JSON.stringify({ inviteToken }), { headers });
      groupJoinDuration.add(Date.now() - start);

      const body = (() => { try { return JSON.parse(res.body); } catch { return {}; } })();

      const ok = check(res, {
        'group join → 200':      (r) => r.status === 200,
        'memberCount incremented': () => body.data?.memberCount > 1,
      });

      if (!ok) groupJoinFailures.add(1);
    });

    sleep(0.1);
  }

  // ── Checkout for Group ─────────────────────────────────────────────────────
  if (data.tierId) {
    group('3. Group Checkout', () => {
      const res = http.post(`${host}/tickets/checkout`, JSON.stringify({
        eventId:  data.eventId,
        tierId:   data.tierId,
        quantity: 1,
      }), { headers });

      const body = (() => { try { return JSON.parse(res.body); } catch { return {}; } })();

      check(res, {
        'checkout 200/400 (valid responses)': (r) => r.status === 200 || r.status === 201 || r.status === 400,
      });

      if ((res.status === 200 || res.status === 201) && body.success) {
        groupCheckouts.add(1);
      }
    });
  }

  sleep(0.2);
}
