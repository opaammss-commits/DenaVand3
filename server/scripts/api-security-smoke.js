const base = `http://127.0.0.1:${process.env.PORT || 3210}`;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function status(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(options.method) &&
      !headers.has('Origin') && !headers.has('Sec-Fetch-Site')) headers.set('Origin', base);
  const response = await fetch(base + path, { ...options, headers });
  return { status: response.status, body: await response.json().catch(() => ({})), headers: response.headers };
}

const originBlocked = await status('/api/customer/login', {
  method: 'POST',
  headers: { Origin: 'https://attacker.invalid', 'Content-Type': 'application/json' },
  body: JSON.stringify({ phone: '09123456789', password: 'not-a-real-password' })
});
assert(originBlocked.status === 403 && originBlocked.body.error === 'ORIGIN_NOT_ALLOWED',
  'Cross-origin mutation was not rejected');

const fetchMetadataBlocked = await status('/api/customer/login', {
  method: 'POST',
  headers: { 'Sec-Fetch-Site': 'cross-site', 'Content-Type': 'application/json' },
  body: JSON.stringify({ phone: '09123456789', password: 'not-a-real-password' })
});
assert(fetchMetadataBlocked.status === 403, 'Cross-site Fetch Metadata request was not rejected');

const missingOrigin = await status('/api/customer/login', {
  method: 'POST',
  headers: { 'Sec-Fetch-Site': 'none', 'Content-Type': 'application/json' },
  body: JSON.stringify({ phone: '09123456789', password: 'not-a-real-password' })
});
assert(missingOrigin.status === 403, 'Mutation without Origin or same-origin Fetch Metadata was accepted');

const formBlocked = await status('/api/v1/custom-requests', {
  method: 'POST',
  headers: { Origin: base, 'Content-Type': 'application/x-www-form-urlencoded' },
  body: 'customerName=Attacker&customerPhone=09123456789'
});
assert(formBlocked.status === 415, 'Non-JSON mutation body was not rejected');

const malformedJson = await status('/api/customer/login', {
  method: 'POST',
  headers: { Origin: base, 'Content-Type': 'application/json' },
  body: '{'
});
assert(malformedJson.status === 400 && malformedJson.body.error === 'INVALID_JSON',
  'Malformed JSON did not return a safe 400 response');

const unsafeJsonKey = await status('/api/customer/login', {
  method: 'POST',
  headers: { Origin: base, 'Content-Type': 'application/json' },
  body: '{"constructor":{"prototype":{"polluted":true}}}'
});
assert(unsafeJsonKey.status === 400 && unsafeJsonKey.body.error === 'UNSAFE_JSON_KEY',
  'Prototype-sensitive JSON key was not rejected');

const oversizedBody = await status('/api/customer/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ padding: 'a'.repeat(6 * 1024 * 1024) })
});
assert(oversizedBody.status === 413 && oversizedBody.body.error === 'REQUEST_BODY_TOO_LARGE',
  'Oversized JSON body did not return a safe 413 response');

const invalidLimit = await status('/api/v1/products?limit=20abc');
assert(invalidLimit.status === 400, 'Malformed catalog limit was accepted');

const sqlInjectionFilter = await status('/api/v1/products?category=%27%20OR%201%3D1--');
assert(sqlInjectionFilter.status === 200 && Array.isArray(sqlInjectionFilter.body.data) &&
  sqlInjectionFilter.body.data.length === 0, 'SQL injection filter changed the catalog query semantics');

const invalidProductId = await status('/api/v1/products/%3Cscript%3E');
assert(invalidProductId.status === 400, 'Invalid product identifier was accepted');

const invalidPhone = await status('/api/v1/custom-requests', {
  method: 'POST',
  headers: { Origin: base, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    productId: 'dnv-101',
    customerName: 'Security Test',
    customerPhone: '09abc1234567',
    details: 'Security input validation test',
    note: ''
  })
});
assert(invalidPhone.status === 400, 'Malformed phone input was normalized into a valid phone number');

const headers = await status('/api/v1/products');
assert(headers.headers.get('content-security-policy')?.includes("default-src 'none'"),
  'API Content Security Policy header is missing');
assert(headers.headers.get('x-content-type-options') === 'nosniff',
  'X-Content-Type-Options header is missing');

console.log('API security smoke test passed: origin, fetch metadata, content type, JSON parsing, input validation and security headers.');
