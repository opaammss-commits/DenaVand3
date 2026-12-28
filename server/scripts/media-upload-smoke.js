const base = `http://127.0.0.1:${process.env.PORT || 3210}`;
const username = process.env.ADMIN_USERNAME;
const password = process.env.ADMIN_PASSWORD;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const origin = { Origin: base };
const unauthorized = await fetch(base + '/api/media', {
  method: 'POST', headers: { ...origin, 'Content-Type': 'application/octet-stream' }, body: Buffer.from('not-an-image')
});
assert(unauthorized.status === 401, 'Unauthenticated media upload was accepted');

const loginResponse = await fetch(base + '/api/admin/login', {
  method: 'POST',
  headers: { ...origin, 'Content-Type': 'application/json' },
  body: JSON.stringify({ username, password })
});
const login = await loginResponse.json();
const cookie = (loginResponse.headers.getSetCookie?.() || []).map(value => value.split(';')[0]).join('; ');
assert(loginResponse.ok && cookie && login.csrfToken, 'Admin login failed in media upload smoke test');

const csrfHeaders = { ...origin, Cookie: cookie, 'X-CSRF-Token': login.csrfToken };
const missingCsrf = await fetch(base + '/api/media', {
  method: 'POST', headers: { ...origin, Cookie: cookie, 'Content-Type': 'application/octet-stream' }, body: Buffer.from('not-an-image')
});
assert(missingCsrf.status === 403, 'Authenticated upload without CSRF token was accepted');
const wrongType = await fetch(base + '/api/media', {
  method: 'POST', headers: { ...csrfHeaders, 'Content-Type': 'image/png' }, body: Buffer.from('not-an-image')
});
assert(wrongType.status === 415, 'Unsupported upload content type was accepted');

const invalidImage = await fetch(base + '/api/media', {
  method: 'POST', headers: { ...csrfHeaders, 'Content-Type': 'application/octet-stream' },
  body: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')
});
assert(invalidImage.status === 415, 'SVG or non-raster content was accepted');

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==',
  'base64'
);
const uploaded = await fetch(base + '/api/media', {
  method: 'POST', headers: { ...csrfHeaders, 'Content-Type': 'application/octet-stream' }, body: png
});
const payload = await uploaded.json().catch(() => ({}));
assert(uploaded.status === 201 && /^\/api\/media\/[0-9a-f-]{36}$/i.test(payload.data?.url || ''),
  `Valid raster image upload did not return an opaque media URL (HTTP ${uploaded.status}; ${JSON.stringify(payload)})`);

const served = await fetch(base + payload.data.url);
const servedBytes = Buffer.from(await served.arrayBuffer());
assert(served.status === 200 && served.headers.get('content-type') === 'image/webp' &&
  served.headers.get('x-content-type-options') === 'nosniff' &&
  served.headers.get('content-security-policy')?.includes('sandbox') &&
  servedBytes.subarray(0, 4).toString() === 'RIFF' &&
  servedBytes.subarray(8, 12).toString() === 'WEBP',
  'Stored image was not safely normalized and served as WebP');

const traversal = await fetch(base + '/api/media/%252e%252e%252fserver%252findex.js');
assert(traversal.status === 404, 'Media path traversal was not rejected');

const tooLarge = await fetch(base + '/api/media', {
  method: 'POST',
  headers: { ...csrfHeaders, 'Content-Type': 'application/octet-stream' },
  body: Buffer.alloc(8 * 1024 * 1024 + 1, 0x41)
});
assert(tooLarge.status === 413, 'Oversized media upload was accepted');

console.log('Secure media upload smoke test passed: authentication, CSRF, MIME gate, SVG rejection, server-side WebP re-encoding, safe serving and size limits.');
