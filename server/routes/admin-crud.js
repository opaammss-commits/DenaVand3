import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAdmin, requireAdminCsrf, requireAdminPermission } from '../auth/admin-auth.js';
import { createRateLimitOptions, getClientIp } from '../middleware/rate-limit.js';

const router = Router();
const adminCrudReadRateLimit = rateLimit(createRateLimitOptions({
  name: 'admin-crud-read',
  rule: { id: 'ip', max: 120, windowMs: 60 * 1000, key: getClientIp },
  errorCode: 'ADMIN_READ_RATE_LIMITED'
}));
const adminCrudWriteRateLimit = rateLimit(createRateLimitOptions({
  name: 'admin-crud-write',
  rule: { id: 'ip', max: 60, windowMs: 60 * 1000, key: getClientIp },
  errorCode: 'ADMIN_WRITE_RATE_LIMITED'
}));
const ORDER_STATUSES = new Set(['pending', 'processing', 'shipped', 'delivered', 'cancelled']);

function badRequest(message = 'INVALID_REQUEST') {
  return Object.assign(new Error(message), { status: 400 });
}
function normalizeText(value, max, required = false) {
  if (typeof value !== 'string') throw badRequest();
  const result = value.trim();
  if ((required && !result) || result.length > max) throw badRequest();
  return result;
}
function normalizeEmail(value) {
  const email = value == null || value === '' ? null : normalizeText(value, 191).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw badRequest();
  return email;
}
function normalizePhone(value) {
  if (value == null || value === '') return null;
  if (typeof value !== 'string') throw badRequest();
  let phone = value.trim()
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\s()-]/g, '');
  if (phone.startsWith('+98')) phone = '0' + phone.slice(3);
  else if (phone.startsWith('0098')) phone = '0' + phone.slice(4);
  if (!/^09\d{9}$/.test(phone)) throw badRequest();
  return phone;
}

router.get('/customers', adminCrudReadRateLimit, requireAdmin, requireAdminPermission('customers:read'), async (_req, res, next) => {
  try {
    const [rows] = await pool.execute(`
      SELECT c.id, c.name, c.email, c.phone, c.is_active, c.email_verified_at, c.phone_verified_at,
        c.created_at, c.updated_at,
        (SELECT COUNT(*) FROM orders o WHERE o.customer_id=c.id) AS orders_count,
        (SELECT COALESCE(SUM(o.grand_total),0) FROM orders o WHERE o.customer_id=c.id) AS spent
      FROM customers c ORDER BY c.created_at DESC LIMIT 1000`);
    const [addresses] = await pool.execute(
      'SELECT id, customer_id, title, recipient_name, phone, province, city, address_line, postal_code, is_default FROM customer_addresses ORDER BY customer_id, is_default DESC, id'
    );
    const byCustomer = new Map();
    for (const address of addresses) {
      const key = String(address.customer_id);
      if (!byCustomer.has(key)) byCustomer.set(key, []);
      byCustomer.get(key).push(address);
    }
    res.set('Cache-Control', 'no-store').json({ data: rows.map(row => ({
      id: String(row.id), name: row.name, email: row.email || '', phone: row.phone || '',
      active: Boolean(row.is_active), orders: Number(row.orders_count || 0),
      spent: Number(row.spent || 0), joined: row.created_at,
      emailVerifiedAt: row.email_verified_at, phoneVerifiedAt: row.phone_verified_at,
      addresses: byCustomer.get(String(row.id)) || []
    })) });
  } catch (error) { next(error); }
});

router.post('/customers', adminCrudWriteRateLimit, requireAdmin, requireAdminPermission('customers:write'), requireAdminCsrf, async (req, res, next) => {
  try {
    const name = normalizeText(req.body?.name, 160, true);
    const email = normalizeEmail(req.body?.email);
    const phone = normalizePhone(req.body?.phone);
    if (!email && !phone) throw badRequest();
    const [result] = await pool.execute(
      'INSERT INTO customers (name,email,phone,is_active) VALUES (?,?,?,1)', [name,email,phone]
    );
    res.status(201).set('Cache-Control','no-store').json({ data: { id: String(result.insertId) } });
  } catch (error) { next(error); }
});

router.patch('/customers/:id', adminCrudWriteRateLimit, requireAdmin, requireAdminPermission('customers:write'), requireAdminCsrf, async (req, res, next) => {
  if (!/^\d+$/.test(req.params.id)) return res.status(400).json({ error: 'INVALID_CUSTOMER_ID' });
  try {
    const allowed = ['name','email','phone','active'];
    if (!req.body || Object.keys(req.body).some(key => !allowed.includes(key)) || !Object.keys(req.body).length) throw badRequest();
    const [existing] = await pool.execute('SELECT id FROM customers WHERE id=? LIMIT 1', [req.params.id]);
    if (!existing.length) return res.status(404).json({ error: 'CUSTOMER_NOT_FOUND' });
    const updates = [];
    const values = [];
    if ('name' in req.body) { updates.push('name=?'); values.push(normalizeText(req.body.name,160,true)); }
    if ('email' in req.body) { updates.push('email=?'); values.push(normalizeEmail(req.body.email)); }
    if ('phone' in req.body) { updates.push('phone=?'); values.push(normalizePhone(req.body.phone)); }
    if ('active' in req.body) {
      if (typeof req.body.active !== 'boolean') throw badRequest();
      updates.push('is_active=?'); values.push(req.body.active ? 1 : 0);
    }
    if ('email' in req.body || 'phone' in req.body) {
      const [current] = await pool.execute('SELECT email,phone FROM customers WHERE id=?', [req.params.id]);
      const nextEmail = 'email' in req.body ? normalizeEmail(req.body.email) : current[0].email;
      const nextPhone = 'phone' in req.body ? normalizePhone(req.body.phone) : current[0].phone;
      if (!nextEmail && !nextPhone) throw badRequest('CUSTOMER_CONTACT_REQUIRED');
    }
    values.push(req.params.id);
    await pool.execute(`UPDATE customers SET ${updates.join(',')} WHERE id=?`, values);
    res.json({ saved: true });
  } catch (error) { next(error); }
});

router.get('/orders/:orderNumber', (req, res, next) => {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(req.params.orderNumber)) return res.status(400).json({ error: 'INVALID_ORDER_NUMBER' });
  next();
}, adminCrudReadRateLimit, requireAdmin, requireAdminPermission('orders:read'), async (req, res, next) => {
  try {
    const [orders] = await pool.execute(
      'SELECT id, order_number, customer_id, status, payment_status, subtotal, discount_total, shipping_total, grand_total, customer_snapshot, shipping_snapshot, notes, placed_at, created_at, updated_at FROM orders WHERE order_number=? LIMIT 1',
      [req.params.orderNumber]
    );
    if (!orders.length) return res.status(404).json({ error: 'ORDER_NOT_FOUND' });
    const order = orders[0];
    const [items] = await pool.execute(
      'SELECT product_id, sku_snapshot, title_snapshot, unit_price, quantity, line_total, options_snapshot FROM order_items WHERE order_id=? ORDER BY id',
      [order.id]
    );
    res.set('Cache-Control','no-store').json({ data: {
      id: order.order_number, customerId: order.customer_id == null ? null : String(order.customer_id),
      status: order.status, paymentStatus: order.payment_status,
      subtotal: Number(order.subtotal), discountTotal: Number(order.discount_total),
      shippingTotal: Number(order.shipping_total), total: Number(order.grand_total),
      customer: order.customer_snapshot, shipping: order.shipping_snapshot, notes: order.notes || '',
      placedAt: order.placed_at, createdAt: order.created_at,
      items: items.map(item => ({ ...item, unitPrice: Number(item.unit_price), quantity: Number(item.quantity), lineTotal: Number(item.line_total) }))
    }});
  } catch (error) { next(error); }
});

router.patch('/orders/:orderNumber', (req, res, next) => {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(req.params.orderNumber)) return res.status(400).json({ error: 'INVALID_ORDER_NUMBER' });
  next();
}, adminCrudWriteRateLimit, requireAdmin, requireAdminPermission('orders:write'), requireAdminCsrf, async (req, res, next) => {
  const { status, notes } = req.body || {};
  if ((status !== undefined && !ORDER_STATUSES.has(status)) ||
      (notes !== undefined && (typeof notes !== 'string' || notes.length > 4000 || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(notes))) ||
      (status === undefined && notes === undefined) ||
      Object.keys(req.body || {}).some(key => !['status','notes'].includes(key))) {
    return res.status(400).json({ error: 'INVALID_ORDER_UPDATE' });
  }
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [existing] = await connection.execute(
      'SELECT id, status, stock_reserved_at, stock_released_at FROM orders WHERE order_number=? FOR UPDATE',
      [req.params.orderNumber]
    );
    if (!existing.length) {
      await connection.rollback();
      return res.status(404).json({ error: 'ORDER_NOT_FOUND' });
    }
    const order = existing[0];
    const transitions = {
      pending: new Set(['processing', 'cancelled']),
      processing: new Set(['shipped', 'cancelled']),
      shipped: new Set(['delivered']),
      delivered: new Set(),
      cancelled: new Set()
    };
    if (status !== undefined && status !== order.status &&
        !(transitions[order.status] || new Set()).has(status)) {
      await connection.rollback();
      return res.status(409).json({ error: 'INVALID_ORDER_STATUS_TRANSITION' });
    }
    if (status === 'cancelled' && order.status !== 'cancelled' &&
        order.stock_reserved_at && !order.stock_released_at) {
      const [items] = await connection.execute(
        'SELECT product_id, quantity FROM order_items WHERE order_id=? AND product_id IS NOT NULL',
        [order.id]
      );
      for (const item of items) {
        await connection.execute('UPDATE products SET stock=stock+? WHERE id=?', [item.quantity, item.product_id]);
        await connection.execute("UPDATE products SET payload=JSON_SET(payload, '$.stock', stock) WHERE id=?", [item.product_id]);
      }
      await connection.execute('UPDATE orders SET stock_released_at=UTC_TIMESTAMP() WHERE id=?', [order.id]);
    }
    const fields = [];
    const values = [];
    if (status !== undefined) { fields.push('status=?'); values.push(status); }
    if (notes !== undefined) { fields.push('notes=?'); values.push(notes.trim()); }
    values.push(req.params.orderNumber);
    if (fields.length) await connection.execute(`UPDATE orders SET ${fields.join(',')} WHERE order_number=?`, values);
    await connection.commit();
    res.json({ saved: true });
  } catch (error) {
    if (connection) { try { await connection.rollback(); } catch { /* Preserve original error. */ } }
    next(error);
  } finally {
    connection?.release();
  }
});

export default router;
