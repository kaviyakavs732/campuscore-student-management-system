import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
const TEST_EMAIL = __ENV.TEST_EMAIL || 'admin@campus.edu';
const TEST_PASSWORD = __ENV.TEST_PASSWORD || 'AdminPass123';

export const options = {
  stages: [
    { duration: '20s', target: 50 },   // Ramp to 50 concurrent VUs
    { duration: '30s', target: 100 },  // Ramp to 100 concurrent VUs
    { duration: '30s', target: 500 },  // Stress peak at 500 concurrent VUs
    { duration: '20s', target: 0 },    // Ramp down cleanly
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.02'],
  },
};

export function setup() {
  const loginRes = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
    {
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
    },
  );

  check(loginRes, {
    'setup login succeeded': (r) => r.status === 200,
  });

  return { cookies: loginRes.cookies };
}

export default function (data) {
  const jar = http.cookieJar();
  if (data.cookies && data.cookies.campuscore_session && data.cookies.campuscore_session[0]) {
    jar.set(BASE_URL, 'campuscore_session', data.cookies.campuscore_session[0].value);
  }

  const statsRes = http.get(`${BASE_URL}/api/students/stats`);
  check(statsRes, {
    'stats status 200': (r) => r.status === 200,
  });

  const searchRes = http.get(`${BASE_URL}/api/students?search=IT&page=1&limit=10`);
  check(searchRes, {
    'students list status 200': (r) => r.status === 200,
  });

  sleep(0.5);
}
