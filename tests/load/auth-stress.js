/**
 * auth-stress.js — k6 Load Test: Authentication Flow Stress
 * ─────────────────────────────────────────────────────────────────────────────
 * Simulates concurrent registration and login bursts typical of a fest
 * where hundreds of students register accounts minutes before ticket sale.
 *
 * Stages:
 *   - Phase 1: 100 VUs × 30s  — registration surge
 *   - Phase 2: 200 VUs × 45s  — login + re-auth peak
 *   - Phase 3: 50 VUs  × 15s  — cooldown
 *
 * Metrics:
 *   - auth_register_duration_ms  (p95 < 500ms)
 *   - auth_login_duration_ms     (p95 < 300ms)
 *   - auth_failures              (count == 0 for valid creds)
 *
 * Run:
 *   API_URL="http://localhost:3000" k6 run tests/load/auth-stress.js \
 *     --out json=tests/load/results/auth-stress-$(date +%s).json
 * ─────────────────────────────────────────────────────────────────────────────
 */

import http         from 'k6/http';
import { check, sleep, group } from 'k6';
import { Counter, Trend } from 'k6/metrics';

const registerDuration = new Trend('auth_register_duration_ms', true);
const loginDuration    = new Trend('auth_login_duration_ms', true);
const authFailures     = new Counter('auth_failures');
const loginSuccesses   = new Counter('login_successes');
const registerCreated  = new Counter('register_created');

export const options = {
  stages: [
    { duration: '30s', target: 100 }, // Registration surge
    { duration: '45s', target: 200 }, // Login peak
    { duration: '15s', target: 0   }, // Cooldown
  ],
  thresholds: {
    'http_req_duration':           ['p(95)<600'],
    'http_req_failed':             ['rate<0.05'],
    'auth_register_duration_ms':   ['p(95)<500'],
    'auth_login_duration_ms':      ['p(95)<300'],
    'auth_failures':               ['count==0'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

const SEEDED_ACCOUNTS = [
  { email: 'buyer@vault.com',   password: 'securepassword123' },
  { email: 'admin@vault.com',   password: 'securepassword123' },
  { email: 'scanner@vault.com', password: 'securepassword123' },
];

export default function () {
  const host    = __ENV.API_URL || 'http://localhost:3000';
  const headers = { 'Content-Type': 'application/json' };
  const vuId    = __VU;
  const iter    = __ITER;

  // ── Group 1: Register a unique user (first 50% of iterations) ─────────────
  group('1. Registration', () => {
    const email    = `testvuser_${vuId}_${iter}_${Date.now()}@fest.vault`;
    const payload  = JSON.stringify({
      email,
      password: 'testfestpassword99',
      name:     `Test User ${vuId}-${iter}`,
    });

    const start = Date.now();
    const res   = http.post(`${host}/auth/register`, payload, { headers });
    registerDuration.add(Date.now() - start);

    const body = (() => { try { return JSON.parse(res.body); } catch { return {}; } })();

    const ok = check(res, {
      'register → 201 or 200':     (r) => r.status === 200 || r.status === 201,
      'register response success': ()  => body.success === true,
      'user id returned':          ()  => !!body.data?.user?.id,
    });

    if (ok && body.success) {
      registerCreated.add(1);
    } else if (res.status !== 409) {
      // 409 = email conflict (expected on re-runs) — anything else is failure
      authFailures.add(1);
    }
  });

  sleep(0.2);

  // ── Group 2: Login with seeded account ────────────────────────────────────
  group('2. Login', () => {
    const account = SEEDED_ACCOUNTS[vuId % SEEDED_ACCOUNTS.length];
    const payload = JSON.stringify(account);

    const start = Date.now();
    const res   = http.post(`${host}/auth/login`, payload, { headers });
    loginDuration.add(Date.now() - start);

    const body = (() => { try { return JSON.parse(res.body); } catch { return {}; } })();

    const ok = check(res, {
      'login → 200':              (r) => r.status === 200,
      'accessToken present':      ()  => !!body.data?.accessToken,
      'user object present':      ()  => !!body.data?.user?.id,
      'user role valid':          ()  => ['ADMIN','SCANNER','BUYER'].includes(body.data?.user?.role),
    });

    if (ok && body.data?.accessToken) {
      loginSuccesses.add(1);

      // ── Group 3: Authenticated /auth/me check ─────────────────────────────
      group('3. Session Verify', () => {
        const meRes = http.get(`${host}/auth/me`, {
          headers: {
            ...headers,
            Authorization: `Bearer ${body.data.accessToken}`,
          },
        });
        check(meRes, {
          'GET /auth/me → 200':    (r) => r.status === 200,
          '/auth/me user matches': (r) => {
            try {
              return JSON.parse(r.body).data?.user?.email === account.email;
            } catch { return false; }
          },
        });
      });
    } else {
      authFailures.add(1);
    }
  });

  sleep(0.1);
}
