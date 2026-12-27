const base = `http://127.0.0.1:${process.env.PORT || 3210}`;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
async function request(path, { method = 'GET', body, cookie, csrf } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ? { Origin: base } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(csrf ? { 'X-CSRF-Token': csrf } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const payload = response.status === 204 ? null : await response.json().catch(() => ({}));
  return { response, payload, cookie: (response.headers.getSetCookie?.() || [])
    .map(value => value.split(';')[0]).join('; ') };
}

const suffix = 'auth-ci';
const phone = '09123456781';
const password = 'CI-Customer-Password-2026!';
const registration = await request('/api/customer/register', {
  method: 'POST',
  body: { name: 'CI Customer', phone, email: `ci-customer-${suffix}@example.test`, password }
});
assert(registration.response.status === 201, `Customer registration failed: ${registration.response.status}`);
assert(registration.payload.authenticated && registration.payload.csrfToken, 'Registration did not create an authenticated session');
assert(registration.payload.customer.phoneVerified === false, 'New phone must remain unverified until SMS OTP confirmation');
assert(registration.cookie.includes('denavand_customer='), 'Customer session cookie was not set');
const cookie = registration.cookie;
const csrf = registration.payload.csrfToken;

const session = await request('/api/customer/session', { cookie });
assert(session.response.ok && session.payload.customer.phone === phone, 'Customer session restore failed');

const customerCannotAccessAdmin = await request('/api/admin/state', { cookie });
assert(customerCannotAccessAdmin.response.status === 401,
  'A customer session was incorrectly accepted by an admin API');

const badCsrf = await request('/api/customer/logout', { method: 'POST', cookie, csrf: 'invalid-token' });
assert(badCsrf.response.status === 403, 'Customer logout accepted an invalid CSRF token');

const logout = await request('/api/customer/logout', { method: 'POST', cookie, csrf });
assert(logout.response.status === 204, 'Customer logout failed');
const afterLogout = await request('/api/customer/session', { cookie });
assert(afterLogout.response.status === 401, 'Revoked customer session remained usable');

const login = await request('/api/customer/login', {
  method: 'POST',
  body: { phone, password }
});
assert(login.response.ok && login.payload.authenticated, 'Customer login failed');
const wrongPassword = await request('/api/customer/login', {
  method: 'POST',
  body: { phone, password: 'wrong-password' }
});
assert(wrongPassword.response.status === 401, 'Invalid customer password was accepted');

console.log('Customer auth smoke test passed: register, session, CSRF, logout revocation, login.');
