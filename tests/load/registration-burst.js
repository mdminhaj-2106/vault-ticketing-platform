import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 50 },  // Ramp up
    { duration: '10s', target: 200 }, // Concurrent load peak
    { duration: '5s', target: 0 },   // Ramp down
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],            // Error rate < 1%
    http_req_duration: ['p(95)<250'],         // 95% of queries < 250ms
  },
};

export default function () {
  const host = __ENV.API_URL || 'http://localhost:3000';
  const url = `${host}/tickets/checkout`;
  const payload = JSON.stringify({
    eventId: 'evt_infinito_2026',
    tierId: 'tier_general_admission',
    quantity: 1,
  });

  const params = {
    headers: {
      'Content-Type': 'application/json',
    },
  };

  const res = http.post(url, payload, params);
  
  check(res, {
    'status is 201': (r) => r.status === 201 || r.status === 200,
    'has transaction token': (r) => {
      const parsed = JSON.parse(r.body);
      return parsed.success && parsed.data.gatewayOrderId !== undefined;
    }
  });

  sleep(0.1);
}
