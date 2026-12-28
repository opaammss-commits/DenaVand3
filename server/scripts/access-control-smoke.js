import { hasAdminPermission } from '../auth/admin-auth.js';

const base = `http://127.0.0.1:${process.env.PORT || 3210}`;
const username = process.env.ADMIN_USERNAME;
const password = process.env.ADMIN_PASSWORD;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(hasAdminPermission('owner', 'admin:state:write'), 'Owner role is missing full access');
assert(hasAdminPermission('customer_support', 'customers:write') &&
  !hasAdminPermission('customer_support', 'orders:write'), 'Customer support permission boundary is incorrect');
assert(hasAdminPermission('order_manager', 'orders:write') &&
  !hasAdminPermission('order_manager', 'customers:write'), 'Order manager permission boundary is incorrect');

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
  return {
    response,
    payload,
    cookie: (response.headers.getSetCookie?.() || []).map(value => value.split(';')[0]).join('; ')
  };
}

// Private admin APIs must reject anonymous callers before reading or mutating data.
for (const [path, method] of [
  ['/api/admin/state', 'GET'],
  ['/api/admin/customers', 'GET'],
  ['/api/admin/orders/CI-CRUD-ORDER', 'GET'],
  ['/api/admin/customers', 'POST']
]) {
  const result = await request(path, {
    method,
    body: method === 'POST' ? { name: 'Unauthorized', phone: '09123456783' } : undefined
  });
  assert(result.response.status === 401, `Anonymous ${method} ${path} was not rejected`);
}

assert(username && password, 'CI admin credentials are missing');
const login = await request('/api/admin/login', {
  method: 'POST',
  body: { username, password }
});
assert(login.response.ok && login.cookie && login.payload.csrfToken, 'Restricted-role admin login failed');
assert(login.payload.role === 'customer_support', 'API did not issue the configured customer_support role');
const cookie = login.cookie;
const csrf = login.payload.csrfToken;

const adminCannotUseCustomerSession = await request('/api/customer/session', { cookie });
assert(adminCannotUseCustomerSession.response.status === 401,
  'An admin session was incorrectly accepted by a customer API');

const session = await request('/api/admin/session', { cookie });
assert(session.response.ok && session.payload.role === 'customer_support', 'Admin session did not preserve the signed role');
assert(session.payload.permissions.includes('customers:read') &&
  session.payload.permissions.includes('customers:write') &&
  session.payload.permissions.includes('orders:read') &&
  !session.payload.permissions.includes('orders:write'), 'Role permission set is incorrect');

const customers = await request('/api/admin/customers', { cookie });
assert(customers.response.ok && Array.isArray(customers.payload.data), 'Customer support could not read customer records');

const createCustomer = await request('/api/admin/customers', {
  method: 'POST',
  cookie,
  csrf,
  body: { name: 'Access Control Test', phone: '09123456782', email: 'access-control@example.test' }
});
assert(createCustomer.response.status === 201, 'Customer support could not perform its permitted customer write');

const order = await request('/api/admin/orders/CI-CRUD-ORDER', { cookie });
assert(order.response.ok && order.payload.data.id === 'CI-CRUD-ORDER', 'Customer support could not read order details');

const deniedOrderWrite = await request('/api/admin/orders/CI-CRUD-ORDER', {
  method: 'PATCH',
  cookie,
  csrf,
  body: { status: 'shipped' }
});
assert(deniedOrderWrite.response.status === 403 &&
  deniedOrderWrite.payload.error === 'ADMIN_PERMISSION_DENIED',
  'Customer support was able to change order status');

const deniedMediaUpload = await fetch(base + '/api/media', {
  method: 'POST',
  headers: { Origin: base, Cookie: cookie, 'X-CSRF-Token': csrf, 'Content-Type': 'application/octet-stream' },
  body: Buffer.from('not-an-image')
});
assert(deniedMediaUpload.status === 403,
  'Customer support was allowed to upload media without the owner catalog permission');

const deniedAuditRead = await request('/api/admin/security-events', { cookie });
assert(deniedAuditRead.response.status === 403, 'Customer support accessed owner-only security audit events');

const deniedStateRead = await request('/api/admin/state', { cookie });
assert(deniedStateRead.response.status === 403, 'Customer support accessed the full admin state');

const deniedStateWrite = await request('/api/admin/state', {
  method: 'PUT',
  cookie,
  csrf,
  body: { data: { denavand_seo_settings: { unauthorized: true } } }
});
assert(deniedStateWrite.response.status === 403, 'Customer support changed owner-only admin state');

console.log('Access control smoke test passed: anonymous denial, role claims, allowed customer access, denied order/media/state permissions.');
