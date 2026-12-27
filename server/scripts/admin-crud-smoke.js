import mysql from 'mysql2/promise';
import { getDatabaseConfig } from '../db/config.js';

const base = `http://127.0.0.1:${process.env.PORT || 3210}`;
const username = process.env.ADMIN_USERNAME;
const password = process.env.ADMIN_PASSWORD;
if (!username || !password) throw new Error('CI admin credentials are missing');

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
  if (!response.ok) throw new Error(`${method} ${path} returned ${response.status}: ${JSON.stringify(payload)}`);
  return payload;
}

const login = await fetch(base + '/api/admin/login', {
  method: 'POST',
  headers: { Origin: base, 'Content-Type': 'application/json' },
  body: JSON.stringify({ username, password })
});
assert(login.ok, 'Admin login failed in CRUD smoke test');
const cookie = (login.headers.getSetCookie?.() || [])
  .map(value => value.split(';')[0]).join('; ');
const session = await login.json();
assert(cookie && session.csrfToken, 'Admin session cookie or CSRF token missing');
const csrf = session.csrfToken;

const customer = await request('/api/admin/customers', {
  method: 'POST', cookie, csrf,
  body: { name: 'CRUD Test Customer', phone: '09123456780', email: 'crud-test@example.test' }
});
const customerId = customer?.data?.id;
assert(customerId, 'Customer creation did not return an ID');
await request(`/api/admin/customers/${customerId}`, {
  method: 'PATCH', cookie, csrf,
  body: { name: 'CRUD Test Customer Updated', active: false }
});
const customers = await request('/api/admin/customers', { cookie });
const savedCustomer = customers.data.find(item => item.id === customerId);
assert(savedCustomer?.name === 'CRUD Test Customer Updated' && savedCustomer.active === false,
  'Customer update/deactivation did not persist');

const db = await mysql.createConnection(getDatabaseConfig());
let orderId;
try {
  const [created] = await db.execute(
    'INSERT INTO orders (order_number,customer_id,status,payment_status,subtotal,grand_total,customer_snapshot,shipping_snapshot,notes,placed_at) VALUES (?,?,?,?,?,?,?,?,?,NOW())',
    ['CI-CRUD-ORDER', customerId, 'pending', 'unpaid', 2500, 2500,
      JSON.stringify({ name: 'CRUD Test Customer Updated', phone: '09123456780' }),
      JSON.stringify({ province: 'Test', city: 'Test City', address_line: 'CI address' }), 'Initial note']
  );
  orderId = created.insertId;
  await db.execute(
    'INSERT INTO order_items (order_id,product_id,sku_snapshot,title_snapshot,unit_price,quantity,line_total) VALUES (?,?,?,?,?,?,?)',
    [orderId, 'dnv-101', 'CI-CRUD-SKU', 'CI CRUD Order Item', 2500, 1, 2500]
  );
} finally {
  await db.end();
}
const order = await request('/api/admin/orders/CI-CRUD-ORDER', { cookie });
assert(order.data.items.length === 1 && order.data.items[0].title_snapshot === 'CI CRUD Order Item',
  'Order detail did not include its item snapshot');
await request('/api/admin/orders/CI-CRUD-ORDER', {
  method: 'PATCH', cookie, csrf,
  body: { status: 'processing', notes: 'Updated by CRUD smoke test' }
});
const updatedOrder = await request('/api/admin/orders/CI-CRUD-ORDER', { cookie });
assert(updatedOrder.data.status === 'processing' &&
  updatedOrder.data.paymentStatus === 'unpaid' &&
  updatedOrder.data.notes === 'Updated by CRUD smoke test',
  'Order update did not persist safely or changed payment state');

let state = (await request('/api/admin/state', { cookie })).data;
assert(Array.isArray(state.denavand_products) && Array.isArray(state.denavand_categories),
  'Admin catalog state is missing product/category arrays');
const testCategory = {
  id: 'ci-crud-category', slug: 'ci-crud-category', name: 'CI CRUD Category',
  description: 'Category CRUD integration test', parentId: null, order: 999
};
const testProduct = {
  id: 'ci-crud-product', code: 'CI-CRUD-001', slug: 'ci-crud-product',
  title: 'CI CRUD Product', category: testCategory.id, price: 1234, stock: 2, available: true
};
state.denavand_categories.push(testCategory);
state.denavand_products.push(testProduct);
await request('/api/admin/state', { method: 'PUT', cookie, csrf, body: { data: state } });
let publicProducts = await (await fetch(base + '/api/v1/products')).json();
let publicCategories = await (await fetch(base + '/api/v1/categories')).json();
assert(publicProducts.data.some(item => item.id === testProduct.id) &&
  publicCategories.data.some(item => item.id === testCategory.id),
  'Product/category create did not persist to public catalog');

state = (await request('/api/admin/state', { cookie })).data;
state.denavand_products = state.denavand_products.map(item =>
  item.id === testProduct.id ? { ...item, title: 'CI CRUD Product Updated', price: 2345 } : item);
state.denavand_categories = state.denavand_categories.map(item =>
  item.id === testCategory.id ? { ...item, name: 'CI CRUD Category Updated' } : item);
await request('/api/admin/state', { method: 'PUT', cookie, csrf, body: { data: state } });
publicProducts = await (await fetch(base + '/api/v1/products')).json();
publicCategories = await (await fetch(base + '/api/v1/categories')).json();
assert(publicProducts.data.some(item => item.id === testProduct.id &&
  item.title === 'CI CRUD Product Updated' && item.price === 2345) &&
  publicCategories.data.some(item => item.id === testCategory.id &&
  item.name === 'CI CRUD Category Updated'),
  'Product/category update did not persist');

state = (await request('/api/admin/state', { cookie })).data;
state.denavand_products = state.denavand_products.filter(item => item.id !== testProduct.id);
state.denavand_categories = state.denavand_categories.filter(item => item.id !== testCategory.id);
await request('/api/admin/state', { method: 'PUT', cookie, csrf, body: { data: state } });
publicProducts = await (await fetch(base + '/api/v1/products')).json();
publicCategories = await (await fetch(base + '/api/v1/categories')).json();
assert(!publicProducts.data.some(item => item.id === testProduct.id) &&
  !publicCategories.data.some(item => item.id === testCategory.id),
  'Soft deletion did not deactivate product/category from storefront');

await request('/api/admin/logout', { method: 'POST', cookie, csrf });
console.log('Admin CRUD smoke test passed: products, categories, customers, orders.');
