const base = `http://127.0.0.1:${process.env.PORT || 3210}`;
const username = process.env.ADMIN_USERNAME;
const password = process.env.ADMIN_PASSWORD;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function request(path, options = {}) {
  const response = await fetch(base + path, options);
  return { response, payload: await response.json().catch(() => ({})) };
}

const originHeaders = { Origin: base, 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.42' };

// Successful admin authentication clears the failed-attempt bucket.
const adminLogin = await request('/api/admin/login', {
  method: 'POST', headers: originHeaders,
  body: JSON.stringify({ username, password })
});
assert(adminLogin.response.ok && adminLogin.payload.csrfToken, 'Admin login failed before rate-limit test');
const adminCookie = (adminLogin.response.headers.getSetCookie?.() || [])
  .map(value => value.split(';')[0]).join('; ');
assert(adminCookie, 'Admin session cookie missing in rate-limit test');

// The media endpoint is limited after authentication and CSRF checks.
const mediaHeaders = {
  Origin: base, 'X-Forwarded-For': '198.51.100.42', Cookie: adminCookie,
  'X-CSRF-Token': adminLogin.payload.csrfToken,
  'Content-Type': 'application/octet-stream'
};
for (let i = 0; i < 120; i += 1) {
  const result = await fetch(base + '/api/media', {
    method: 'POST', headers: mediaHeaders, body: Buffer.from('not-an-image')
  });
  assert(result.status === 415, `Media request ${i + 1} returned ${result.status} before the configured limit`);
}
const mediaLimited = await fetch(base + '/api/media', {
  method: 'POST', headers: mediaHeaders, body: Buffer.from('not-an-image')
});
assert(mediaLimited.status === 429 && Number(mediaLimited.headers.get('retry-after')) > 0,
  'Media upload rate limit or Retry-After header was not enforced');

// The existing custom-request allowance remains five requests per ten minutes.
for (let i = 0; i < 5; i += 1) {
  const result = await request('/api/v1/custom-requests', {
    method: 'POST', headers: originHeaders, body: JSON.stringify({})
  });
  assert(result.response.status === 400, `Custom request validation changed unexpectedly: ${result.response.status}`);
}
const customLimited = await request('/api/v1/custom-requests', {
  method: 'POST', headers: originHeaders, body: JSON.stringify({})
});
assert(customLimited.response.status === 429 &&
  customLimited.payload.error === 'REQUEST_RATE_LIMITED',
  'Custom-request IP rate limit was not enforced');

// Admin login is limited across requests and exposes a retry delay.
for (let i = 0; i < 8; i += 1) {
  const result = await request('/api/admin/login', {
    method: 'POST', headers: originHeaders,
    body: JSON.stringify({ username, password: 'incorrect-password-for-rate-limit-test' })
  });
  assert(result.response.status === 401, `Admin login failed before the configured limit: ${result.response.status}`);
}
const adminLimited = await request('/api/admin/login', {
  method: 'POST', headers: originHeaders,
  body: JSON.stringify({ username, password: 'incorrect-password-for-rate-limit-test' })
});
assert(adminLimited.response.status === 429 && Number(adminLimited.response.headers.get('retry-after')) > 0,
  'Admin login brute-force limit or Retry-After header was not enforced');

// Customer login has both an IP-wide ceiling and a narrower IP+phone bucket.
for (let i = 0; i < 8; i += 1) {
  const result = await request('/api/customer/login', {
    method: 'POST', headers: originHeaders,
    body: JSON.stringify({ phone: '09123456782', password: 'incorrect-password-for-rate-limit-test' })
  });
  assert(result.response.status === 401,
    `Customer login failed before the configured limit: ${result.response.status}`);
}
const customerLimited = await request('/api/customer/login', {
  method: 'POST', headers: originHeaders,
  body: JSON.stringify({ phone: '09123456782', password: 'incorrect-password-for-rate-limit-test' })
});
assert(customerLimited.response.status === 429 &&
  Number(customerLimited.response.headers.get('retry-after')) > 0,
  'Customer login brute-force limit or Retry-After header was not enforced');

console.log('Database-backed rate-limit smoke tests passed: media, custom requests, admin login, customer login and Retry-After.');
