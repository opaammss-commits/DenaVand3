import mysql from 'mysql2/promise';
import { getDatabaseConfig } from '../db/config.js';

const base = `http://127.0.0.1:${process.env.PORT || 3210}`;
const adminUsername = process.env.ADMIN_USERNAME;
const adminPassword = process.env.ADMIN_PASSWORD;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
async function request(path, { method = 'GET', body, cookie, csrf, headers = {} } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) ? { Origin: base } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      ...headers
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const payload = response.status === 204 ? null : await response.json().catch(() => ({}));
  return { response, payload, cookie: (response.headers.getSetCookie?.() || [])
    .map(value => value.split(';')[0]).join('; ') };
}
function shipping() {
  return {
    recipientName: 'CI Customer', phone: '09123456781',
    province: 'تهران', city: 'تهران', address: 'CI test address number 12',
    postalCode: '1234567890'
  };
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
assert(/HttpOnly/i.test(registration.response.headers.get('set-cookie') || '') &&
  /SameSite=Strict/i.test(registration.response.headers.get('set-cookie') || '') &&
  /Path=\//i.test(registration.response.headers.get('set-cookie') || ''),
  'Customer cookie is missing required HttpOnly, SameSite=Strict, or Path attributes');
assert(!/Domain=/i.test(registration.response.headers.get('set-cookie') || ''),
  'Customer cookie must remain host-only');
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
const customerCookie = login.cookie;
const customerCsrf = login.payload.csrfToken;
const wrongPassword = await request('/api/customer/login', {
  method: 'POST',
  body: { phone, password: 'wrong-password' }
});
assert(wrongPassword.response.status === 401, 'Invalid customer password was accepted');

const db = await mysql.createConnection(getDatabaseConfig());
try {
  const productPayload = {
    id: 'ci-order-product', code: 'CI-ORDER-001', slug: 'ci-order-product',
    title: 'CI Order Product', price: 2500, stock: 2, available: true,
    sizes: ['M'], sizePrices: { M: 3000 }, category: ''
  };
  await db.execute(
    'INSERT INTO products (id,sku,slug,title,category_id,price,stock,is_active,payload) VALUES (?,?,?,?,NULL,?,?,1,?)',
    ['ci-order-product', 'CI-ORDER-001', 'ci-order-product', 'CI Order Product', 2500, 2, JSON.stringify(productPayload)]
  );
  const [stateRows] = await db.execute(
    'SELECT setting_value FROM site_settings WHERE setting_key=? LIMIT 1', ['admin_state']
  );
  const state = stateRows.length
    ? (typeof stateRows[0].setting_value === 'string' ? JSON.parse(stateRows[0].setting_value) : stateRows[0].setting_value)
    : {};
  state.denavand_discount_campaigns = [
    ...(Array.isArray(state.denavand_discount_campaigns) ? state.denavand_discount_campaigns : []),
    {
      id: 'ci-order-campaign', title: 'CI 20 percent coupon', application: 'coupon',
      type: 'percent', value: 20, maxDiscountAmount: 0, scope: 'store', active: true,
      stackable: false, priority: 1, minOrderAmount: 0, minQuantity: 1,
      startDate: '', startTime: '00:00', endDate: '', endTime: '23:59',
      maxTotalUsage: 1, maxUsagePerCustomer: 1, firstPurchaseOnly: false,
      eligibleProducts: [], excludedProducts: [], eligibleCategories: [], eligibleCustomers: [],
      usedCount: 0, totalDiscountGranted: 0, revenueGenerated: 0, ordersCount: 0,
      coupons: [{ code: 'CI20', active: true, maxUsage: 1, usedCount: 0 }]
    }
  ];
  state.denavand_discount_usage_log = Array.isArray(state.denavand_discount_usage_log)
    ? state.denavand_discount_usage_log : [];
  await db.execute(
    'INSERT INTO site_settings (setting_key,setting_value) VALUES (?,?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)',
    ['admin_state', JSON.stringify(state)]
  );

  const common = {
    items: [{ id: 'ci-order-product', qty: 1, size: 'M', color: 'Natural', customText: '' }],
    couponCodes: ['CI20'], shippingMethod: 'post', shipping: shipping()
  };
  const noPriceTampering = await request('/api/customer/orders', {
    method: 'POST', cookie: customerCookie, csrf: customerCsrf,
    headers: { 'Idempotency-Key': 'ci-order-tamper-price-0001' },
    body: { ...common, items: [{ ...common.items[0], price: 1 }] }
  });
  assert(noPriceTampering.response.status === 400, 'Client-supplied item price was accepted');

  const forgedTotals = await request('/api/customer/orders', {
    method: 'POST', cookie: customerCookie, csrf: customerCsrf,
    headers: { 'Idempotency-Key': 'ci-order-forged-total-0001' },
    body: { ...common, discountTotal: 0, total: 1 }
  });
  assert(forgedTotals.response.status === 400, 'Client-supplied order totals were accepted');

  const invalidVariant = await request('/api/customer/orders', {
    method: 'POST', cookie: customerCookie, csrf: customerCsrf,
    headers: { 'Idempotency-Key': 'ci-order-invalid-variant-0001' },
    body: { ...common, items: [{ ...common.items[0], size: 'L' }] }
  });
  assert(invalidVariant.response.status === 400, 'Unconfigured product variant was accepted');

  const invalidQuantity = await request('/api/customer/orders', {
    method: 'POST', cookie: customerCookie, csrf: customerCsrf,
    headers: { 'Idempotency-Key': 'ci-order-invalid-qty-0001' },
    body: { ...common, items: [{ ...common.items[0], qty: 0 }] }
  });
  assert(invalidQuantity.response.status === 400, 'Zero quantity was accepted');

  const insufficientStock = await request('/api/customer/orders', {
    method: 'POST', cookie: customerCookie, csrf: customerCsrf,
    headers: { 'Idempotency-Key': 'ci-order-insufficient-0001' },
    body: { ...common, items: [{ ...common.items[0], qty: 3 }] }
  });
  assert(insufficientStock.response.status === 409, 'Order exceeding available stock was accepted');

  const idempotencyKey = 'ci-order-idempotency-0001';
  const created = await request('/api/customer/orders', {
    method: 'POST', cookie: customerCookie, csrf: customerCsrf,
    headers: { 'Idempotency-Key': idempotencyKey }, body: common
  });
  assert(created.response.status === 201, `Order creation failed: ${JSON.stringify(created.payload)}`);
  assert(created.payload.data.status === 'pending' && created.payload.data.paymentStatus === 'unpaid',
    'New order must be pending and unpaid');
  assert(created.payload.data.subtotal === 3000 && created.payload.data.discountTotal === 600 &&
    created.payload.data.total === 147400, 'Server did not calculate authoritative variant price and discount');

  const repeated = await request('/api/customer/orders', {
    method: 'POST', cookie: customerCookie, csrf: customerCsrf,
    headers: { 'Idempotency-Key': idempotencyKey }, body: common
  });
  assert(repeated.response.ok && repeated.payload.data.reused === true &&
    repeated.payload.data.orderNumber === created.payload.data.orderNumber,
    'Repeated idempotent submission created a duplicate order');

  const exhaustedCoupon = await request('/api/customer/orders', {
    method: 'POST', cookie: customerCookie, csrf: customerCsrf,
    headers: { 'Idempotency-Key': 'ci-order-coupon-exhausted-0001' }, body: common
  });
  assert(exhaustedCoupon.response.status === 409,
    'A coupon that reached its usage limit was silently accepted on a new order');

  const [savedItems] = await db.execute(
    'SELECT unit_price, quantity, line_total FROM order_items WHERE order_id=(SELECT id FROM orders WHERE order_number=? LIMIT 1)',
    [created.payload.data.orderNumber]
  );
  assert(savedItems.length === 1 && Number(savedItems[0].unit_price) === 3000 &&
    Number(savedItems[0].line_total) === 2400, 'Order item snapshots do not match server totals');
  const [stockAfterOrder] = await db.execute('SELECT stock FROM products WHERE id=?', ['ci-order-product']);
  assert(Number(stockAfterOrder[0].stock) === 1, 'Order creation did not reserve stock atomically');

  const firstAdminLogin = await request('/api/admin/login', {
    method: 'POST', body: { username: adminUsername, password: adminPassword }
  });
  assert(firstAdminLogin.response.ok && firstAdminLogin.payload.csrfToken, 'Admin login failed for session lifecycle test');
  const firstAdminCookie = firstAdminLogin.cookie;
  const adminSetCookie = firstAdminLogin.response.headers.get('set-cookie') || '';
  assert(adminSetCookie.includes('denavand_admin=') && /HttpOnly/i.test(adminSetCookie) &&
    /SameSite=Strict/i.test(adminSetCookie) && /Path=\//i.test(adminSetCookie) &&
    !/Domain=/i.test(adminSetCookie),
    'Admin cookie is missing secure host-only cookie attributes');
  const adminSession = await request('/api/admin/session', { cookie: firstAdminCookie });
  assert(adminSession.response.ok && adminSession.payload.authenticated && adminSession.payload.csrfToken,
    'Admin session could not be restored from the opaque server-side token');
  const badAdminLogout = await request('/api/admin/logout', {
    method: 'POST', cookie: firstAdminCookie, csrf: 'invalid-admin-csrf'
  });
  assert(badAdminLogout.response.status === 403, 'Admin logout accepted an invalid CSRF token');
  const adminLogout = await request('/api/admin/logout', {
    method: 'POST', cookie: firstAdminCookie, csrf: firstAdminLogin.payload.csrfToken
  });
  assert(adminLogout.response.status === 204, 'Admin logout did not revoke the server-side session');
  const revokedAdminSession = await request('/api/admin/session', { cookie: firstAdminCookie });
  assert(revokedAdminSession.response.status === 401, 'Revoked admin session remained usable');

  const adminLogin = await request('/api/admin/login', {
    method: 'POST', body: { username: adminUsername, password: adminPassword }
  });
  assert(adminLogin.response.ok && adminLogin.payload.csrfToken, 'Admin re-login failed after revocation test');
  const adminCookie = adminLogin.cookie;
  const cancelled = await request('/api/admin/orders/' + created.payload.data.orderNumber, {
    method: 'PATCH', cookie: adminCookie, csrf: adminLogin.payload.csrfToken,
    body: { status: 'cancelled' }
  });
  assert(cancelled.response.ok, 'Admin could not cancel pending order');
  const invalidTransition = await request('/api/admin/orders/' + created.payload.data.orderNumber, {
    method: 'PATCH', cookie: adminCookie, csrf: adminLogin.payload.csrfToken,
    body: { status: 'processing' }
  });
  assert(invalidTransition.response.status === 409, 'Cancelled order was allowed to transition back to processing');
  const [stockAfterCancel] = await db.execute('SELECT stock FROM products WHERE id=?', ['ci-order-product']);
  assert(Number(stockAfterCancel[0].stock) === 2, 'Cancelling an order did not restore its reserved stock exactly once');

  const racePayload = {
    items: [{ id: 'ci-order-race-product', qty: 1, size: '', color: '', customText: '' }],
    couponCodes: [], shippingMethod: 'post', shipping: shipping()
  };
  const raceProduct = { id: 'ci-order-race-product', code: 'CI-ORDER-RACE', slug: 'ci-order-race-product',
    title: 'CI Order Race Product', price: 1000, stock: 1, available: true };
  await db.execute(
    'INSERT INTO products (id,sku,slug,title,category_id,price,stock,is_active,payload) VALUES (?,?,?,?,NULL,?,?,1,?)',
    ['ci-order-race-product', 'CI-ORDER-RACE', 'ci-order-race-product', 'CI Order Race Product', 1000, 1, JSON.stringify(raceProduct)]
  );
  const race = await Promise.all([
    request('/api/customer/orders', { method: 'POST', cookie: customerCookie, csrf: customerCsrf,
      headers: { 'Idempotency-Key': 'ci-order-race-request-0001' }, body: racePayload }),
    request('/api/customer/orders', { method: 'POST', cookie: customerCookie, csrf: customerCsrf,
      headers: { 'Idempotency-Key': 'ci-order-race-request-0002' }, body: racePayload })
  ]);
  assert(race.filter(result => result.response.status === 201).length === 1 &&
    race.filter(result => result.response.status === 409).length === 1,
    'Concurrent orders oversold a single remaining unit');

  const customerOrders = await request('/api/customer/orders', { cookie: customerCookie });
  assert(customerOrders.response.ok && customerOrders.payload.data.some(order =>
    order.orderNumber === created.payload.data.orderNumber && order.status === 'cancelled'),
    'Customer order history is not scoped/persisted correctly');
} finally {
  await db.end();
}

console.log('Customer auth and secure order smoke tests passed: authentication, authoritative prices/discounts, idempotency, stock locking, order transitions and cancellation restock.');
