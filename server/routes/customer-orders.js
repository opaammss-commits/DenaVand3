import { rateLimit } from 'express-rate-limit';
import { randomBytes, createHash } from 'node:crypto';
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireCustomer, requireCustomerCsrf } from '../auth/customer-auth.js';
import { evaluateCartDiscounts, recordDiscountRedemptions, normalizeCode } from '../../js/discount-engine.js';
import { createRateLimitOptions, getClientIp } from '../middleware/rate-limit.js';

const router = Router();
const STATE_KEY = 'admin_state';
const MAX_ITEMS = 50;
const MAX_QUANTITY = 100;
const MAX_MONEY = 9000000000000;
const customerOrderAuthRateLimit = rateLimit(createRateLimitOptions({
  name: 'customer-order-auth',
  rule: { id: 'ip', max: 60, windowMs: 10 * 60 * 1000, key: getClientIp },
  errorCode: 'ORDER_RATE_LIMITED'
}));
const customerOrderIpRateLimit = rateLimit(createRateLimitOptions({
  name: 'customer-order-create',
  rule: { id: 'ip', max: 60, windowMs: 10 * 60 * 1000, key: getClientIp },
  errorCode: 'ORDER_RATE_LIMITED'
}));
const customerOrderCustomerRateLimit = rateLimit(createRateLimitOptions({
  name: 'customer-order-create',
  rule: { id: 'customer', max: 30, windowMs: 10 * 60 * 1000,
    key: req => String(req.customerSession?.customerId || '') },
  errorCode: 'ORDER_RATE_LIMITED'
}));

function fail(status, code) {
  return Object.assign(new Error(code), { status, publicCode: code });
}
function parseJson(value, fallback = {}) {
  if (value && typeof value === 'object') return value;
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch { return fallback; }
  }
  return fallback;
}
function cleanText(value, max, required = false) {
  if (typeof value !== 'string') throw fail(400, 'INVALID_ORDER_INPUT');
  const text = value.trim();
  if ((required && !text) || text.length > max || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(text)) {
    throw fail(400, 'INVALID_ORDER_INPUT');
  }
  return text;
}
function money(value, fallback = 0) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= 0 && number <= MAX_MONEY ? number : fallback;
}
function normalizePhone(value) {
  if (typeof value !== 'string') throw fail(400, 'INVALID_SHIPPING_PHONE');
  let phone = value.replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\s()-]/g, '');
  if (phone.startsWith('+98')) phone = '0' + phone.slice(3);
  else if (phone.startsWith('0098')) phone = '0' + phone.slice(4);
  if (!/^09\d{9}$/.test(phone)) throw fail(400, 'INVALID_SHIPPING_PHONE');
  return phone;
}
function parseItems(raw) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_ITEMS) throw fail(400, 'INVALID_ORDER_ITEMS');
  const seenVariants = new Set();
  return raw.map((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw fail(400, 'INVALID_ORDER_ITEMS');
    const allowed = new Set(['id', 'qty', 'size', 'color', 'customText']);
    if (Object.keys(item).some((key) => !allowed.has(key))) throw fail(400, 'CLIENT_PRICE_FIELDS_NOT_ALLOWED');
    const id = cleanText(item.id, 100, true);
    const qty = item.qty;
    if (!Number.isSafeInteger(qty) || qty < 1 || qty > MAX_QUANTITY) throw fail(400, 'INVALID_ITEM_QUANTITY');
    const size = item.size == null ? '' : cleanText(item.size, 80);
    const color = item.color == null ? '' : cleanText(item.color, 80);
    const customText = item.customText == null ? '' : cleanText(item.customText, 120);
    const variantKey = [id, color, size, customText].join('|');
    if (seenVariants.has(variantKey)) throw fail(400, 'DUPLICATE_ORDER_ITEM');
    seenVariants.add(variantKey);
    return { id, qty, size, color, customText };
  });
}
function parseShipping(raw, customer) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw fail(400, 'INVALID_SHIPPING_ADDRESS');
  const province = cleanText(raw.province, 100, true);
  const city = cleanText(raw.city, 100, true);
  const addressLine = cleanText(raw.address, 2000, true);
  const postalCode = String(raw.postalCode ?? '').replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  if (!/^\d{10}$/.test(postalCode)) throw fail(400, 'INVALID_POSTAL_CODE');
  const recipientName = raw.recipientName == null ? customer.name : cleanText(raw.recipientName, 160, true);
  const phone = raw.phone == null ? customer.phone : normalizePhone(raw.phone);
  return { recipientName, phone, province, city, addressLine, postalCode };
}
function newOrderNumber() {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return 'DNV-' + date + '-' + randomBytes(4).toString('hex').toUpperCase();
}
function hashIdempotency(value, customerId) {
  return createHash('sha256').update(String(customerId) + ':' + value).digest('hex');
}

router.post('/orders', customerOrderAuthRateLimit, requireCustomer, requireCustomerCsrf, customerOrderIpRateLimit, customerOrderCustomerRateLimit, async (req, res, next) => {
  let connection;
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body) ||
        Object.keys(req.body).some(key => !['items', 'couponCodes', 'shippingMethod', 'shipping', 'notes'].includes(key))) {
      throw fail(400, 'INVALID_ORDER_INPUT');
    }
    const idempotencyKey = req.get('Idempotency-Key') || '';
    if (!/^[A-Za-z0-9._:-]{16,128}$/.test(idempotencyKey)) throw fail(400, 'IDEMPOTENCY_KEY_REQUIRED');
    const idempotencyHash = hashIdempotency(idempotencyKey, req.customerSession.customerId);
    const items = parseItems(req.body?.items);
    const shipping = parseShipping(req.body?.shipping, req.customerSession.customer);
    const shippingMethod = req.body?.shippingMethod;
    if (!['post', 'courier'].includes(shippingMethod)) throw fail(400, 'INVALID_SHIPPING_METHOD');
    const rawCouponCodes = req.body?.couponCodes === undefined ? [] : req.body.couponCodes;
    if (!Array.isArray(rawCouponCodes) || rawCouponCodes.length > 5 ||
        rawCouponCodes.some(code => typeof code !== 'string' || code.length > 40)) {
      throw fail(400, 'INVALID_COUPON_CODES');
    }
    const couponCodes = rawCouponCodes.map(normalizeCode);
    if (couponCodes.some(code => !code) || new Set(couponCodes).size !== couponCodes.length) {
      throw fail(400, 'INVALID_COUPON_CODES');
    }
    const notes = req.body?.notes == null ? '' : cleanText(req.body.notes, 1000);

    connection = await pool.getConnection();
    await connection.beginTransaction();

    const [lockedCustomers] = await connection.execute(
      'SELECT id FROM customers WHERE id=? AND is_active=1 FOR UPDATE',
      [req.customerSession.customerId]
    );
    if (!lockedCustomers.length) throw fail(401, 'CUSTOMER_AUTH_REQUIRED');

    const [existing] = await connection.execute(
      'SELECT order_number, status, payment_status, subtotal, discount_total, shipping_total, grand_total FROM orders WHERE customer_id=? AND idempotency_key=? LIMIT 1',
      [req.customerSession.customerId, idempotencyHash]
    );
    if (existing.length) {
      await connection.commit();
      const order = existing[0];
      return res.set('Cache-Control', 'no-store').json({
        data: {
          orderNumber: order.order_number, status: order.status, paymentStatus: order.payment_status,
          subtotal: Number(order.subtotal), discountTotal: Number(order.discount_total),
          shippingTotal: Number(order.shipping_total), total: Number(order.grand_total), reused: true
        }
      });
    }

    const [priorOrders] = await connection.execute(
      'SELECT order_number AS id, status FROM orders WHERE customer_id=? AND status<>? FOR UPDATE',
      [req.customerSession.customerId, 'cancelled']
    );
    const customer = req.customerSession.customer;
    const customerOrders = priorOrders.map(order => ({
      customerId: String(req.customerSession.customerId),
      status: order.status,
      statusKey: order.status === 'cancelled' ? 'error' : '',
      id: order.id
    }));

    const productIds = [...new Set(items.map(item => item.id))].sort();
    const placeholders = productIds.map(() => '?').join(',');
    const [productRows] = await connection.execute(
      'SELECT id, sku, title, price, stock, is_active, payload FROM products WHERE id IN (' + placeholders + ') ORDER BY id FOR UPDATE',
      productIds
    );
    if (productRows.length !== productIds.length) throw fail(409, 'PRODUCT_UNAVAILABLE');

    const products = productRows.map(row => {
      if (!row.is_active) throw fail(409, 'PRODUCT_UNAVAILABLE');
      const payload = parseJson(row.payload, {});
      return { ...payload, id: String(row.id), title: row.title, price: Number(row.price), stock: Number(row.stock), available: true, code: row.sku || payload.code || '' };
    });
    const productMap = new Map(products.map(product => [String(product.id), product]));
    const requestedByProduct = new Map();
    for (const item of items) {
      const product = productMap.get(item.id);
      if (!product || !Number.isSafeInteger(product.stock) || product.stock < 0) throw fail(409, 'PRODUCT_UNAVAILABLE');
      if (Array.isArray(product.sizes) && product.sizes.length && !product.sizes.includes(item.size)) {
        throw fail(400, 'INVALID_PRODUCT_VARIANT');
      }
      if (Array.isArray(product.colors) && product.colors.length &&
          !product.colors.some(color => (typeof color === 'string' ? color : color?.name) === item.color)) {
        throw fail(400, 'INVALID_PRODUCT_VARIANT');
      }
      const variantPrice = product.sizePrices && product.sizePrices[item.size];
      if (variantPrice !== undefined && variantPrice !== null && variantPrice !== '') {
        const parsedVariantPrice = Number(variantPrice);
        if (!Number.isSafeInteger(parsedVariantPrice) || parsedVariantPrice < 0 || parsedVariantPrice > MAX_MONEY) {
          throw fail(409, 'PRODUCT_PRICE_UNAVAILABLE');
        }
      }
      requestedByProduct.set(item.id, (requestedByProduct.get(item.id) || 0) + item.qty);
    }
    for (const [id, quantity] of requestedByProduct) {
      if (quantity > productMap.get(id).stock) throw fail(409, 'INSUFFICIENT_STOCK');
    }

    await connection.execute(
      'INSERT INTO site_settings (setting_key, setting_value) VALUES (?, JSON_OBJECT()) ON DUPLICATE KEY UPDATE setting_key=VALUES(setting_key)',
      [STATE_KEY]
    );
    const [stateRows] = await connection.execute(
      'SELECT setting_value FROM site_settings WHERE setting_key=? FOR UPDATE', [STATE_KEY]
    );
    const state = parseJson(stateRows[0]?.setting_value, {});
    const campaigns = Array.isArray(state.denavand_discount_campaigns) ? state.denavand_discount_campaigns : [];
    const usageLog = Array.isArray(state.denavand_discount_usage_log) ? state.denavand_discount_usage_log : [];
    const discountSettings = state.denavand_discount_settings && typeof state.denavand_discount_settings === 'object'
      ? state.denavand_discount_settings : {};
    const evaluation = evaluateCartDiscounts({
      items, products, couponCodes, customer, orders: customerOrders,
      campaigns, settings: discountSettings, usageLog
    });
    if (evaluation.lines.length !== items.length || evaluation.lines.some(line => !line.product || !Number.isSafeInteger(line.unitPrice) || line.unitPrice < 0)) {
      throw fail(409, 'PRODUCT_PRICE_UNAVAILABLE');
    }
    const appliedCouponCodes = new Set(evaluation.appliedCouponCodes);
    if (couponCodes.some(code => !appliedCouponCodes.has(code))) {
      throw fail(409, 'COUPON_NOT_APPLICABLE');
    }
    const subtotal = money(evaluation.rawSubtotal, -1);
    const discountTotal = money(evaluation.totalDiscount, -1);
    const finalSubtotal = money(evaluation.finalSubtotal, -1);
    if ([subtotal, discountTotal, finalSubtotal].some(value => value < 0) ||
        discountTotal > subtotal || finalSubtotal !== subtotal - discountTotal) {
      throw fail(400, 'INVALID_ORDER_TOTAL');
    }

    const siteSettings = state.denavand_site_settings && typeof state.denavand_site_settings === 'object'
      ? state.denavand_site_settings : {};
    const shippingCost = money(siteSettings.shippingCost, 145000);
    const freeShippingThreshold = money(siteSettings.freeShippingThreshold, 3500000);
    const courierSurcharge = money(siteSettings.courierSurcharge, 75000);
    const shippingTotal = shippingMethod === 'post'
      ? (freeShippingThreshold > 0 && finalSubtotal >= freeShippingThreshold ? 0 : shippingCost)
      : shippingCost + courierSurcharge;
    const grandTotal = finalSubtotal + shippingTotal;
    if (!Number.isSafeInteger(grandTotal) || grandTotal > MAX_MONEY) throw fail(400, 'ORDER_TOTAL_OUT_OF_RANGE');

    const orderNumber = newOrderNumber();
    const customerSnapshot = {
      id: String(customer.id), name: customer.name, phone: customer.phone,
      email: customer.email || ''
    };
    const shippingSnapshot = { ...shipping, method: shippingMethod };
    const [inserted] = await connection.execute(
      'INSERT INTO orders (order_number, customer_id, status, payment_status, subtotal, discount_total, shipping_total, grand_total, customer_snapshot, shipping_snapshot, idempotency_key, notes, placed_at, stock_reserved_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(), UTC_TIMESTAMP())',
      [orderNumber, req.customerSession.customerId, 'pending', 'unpaid', subtotal, discountTotal, shippingTotal, grandTotal,
        JSON.stringify(customerSnapshot), JSON.stringify(shippingSnapshot), idempotencyHash, notes]
    );

    for (const item of items) {
      const product = productMap.get(item.id);
      const unitPrice = product.sizePrices && Number.isSafeInteger(Number(product.sizePrices[item.size])) && Number(product.sizePrices[item.size]) > 0
        ? Number(product.sizePrices[item.size]) : Number(product.price);
      const variantKey = [item.id, item.color || '', item.size || '', item.customText || ''].join('|');
      const line = evaluation.lines.find(entry => entry.variantKey === variantKey);
      const lineDiscount = line ? Number(line.lineDiscount || 0) : 0;
      const lineTotal = Math.max(0, unitPrice * item.qty - lineDiscount);
      await connection.execute(
        'INSERT INTO order_items (order_id, product_id, sku_snapshot, title_snapshot, unit_price, quantity, line_total, options_snapshot) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [inserted.insertId, item.id, product.code || null, product.title, unitPrice, item.qty, lineTotal,
          JSON.stringify({ size: item.size, color: item.color, customText: item.customText })]
      );
    }

    for (const [id, quantity] of requestedByProduct) {
      const nextStock = productMap.get(id).stock - quantity;
      const [updated] = await connection.execute(
        'UPDATE products SET stock=?, payload=JSON_SET(payload, "$.stock", CAST(? AS UNSIGNED)) WHERE id=? AND stock>=? AND is_active=1',
        [nextStock, nextStock, id, quantity]
      );
      if (updated.affectedRows !== 1) throw fail(409, 'INSUFFICIENT_STOCK');
    }

    const redemption = recordDiscountRedemptions({
      orderId: orderNumber, orderTotal: grandTotal, customer, evaluation, campaigns, usageLog
    });
    if (!redemption.ok) throw fail(409, 'DISCOUNT_NO_LONGER_AVAILABLE');
    state.denavand_discount_campaigns = redemption.nextCampaigns;
    state.denavand_discount_usage_log = [...usageLog, ...redemption.newLogEntries];
    await connection.execute(
      'UPDATE site_settings SET setting_value=? WHERE setting_key=?',
      [JSON.stringify(state), STATE_KEY]
    );

    await connection.commit();
    res.status(201).set('Cache-Control', 'no-store').json({
      data: {
        orderNumber, status: 'pending', paymentStatus: 'unpaid',
        subtotal, discountTotal, shippingTotal, total: grandTotal, reused: false
      }
    });
  } catch (error) {
    if (connection) {
      try { await connection.rollback(); } catch { /* Preserve original error. */ }
    }
    if (error.code === 'ER_DUP_ENTRY' && req.get('Idempotency-Key')) {
      try {
        const [rows] = await pool.execute(
          'SELECT order_number, status, payment_status, subtotal, discount_total, shipping_total, grand_total FROM orders WHERE customer_id=? AND idempotency_key=? LIMIT 1',
          [req.customerSession.customerId, hashIdempotency(req.get('Idempotency-Key'), req.customerSession.customerId)]
        );
        if (rows.length) {
          const order = rows[0];
          return res.set('Cache-Control', 'no-store').json({ data: {
            orderNumber: order.order_number, status: order.status, paymentStatus: order.payment_status,
            subtotal: Number(order.subtotal), discountTotal: Number(order.discount_total),
            shippingTotal: Number(order.shipping_total), total: Number(order.grand_total), reused: true
          }});
        }
      } catch { /* Return the original duplicate-key failure. */ }
    }
    return next(error);
  } finally {
    connection?.release();
  }
});

router.get('/orders', customerOrderIpRateLimit, requireCustomer, customerOrderCustomerRateLimit, async (req, res, next) => {
  try {
    const [orders] = await pool.execute(
      'SELECT order_number, status, payment_status, subtotal, discount_total, shipping_total, grand_total, created_at FROM orders WHERE customer_id=? ORDER BY created_at DESC LIMIT 100',
      [req.customerSession.customerId]
    );
    res.set('Cache-Control', 'no-store').json({ data: orders.map(order => ({
      orderNumber: order.order_number, status: order.status, paymentStatus: order.payment_status,
      subtotal: Number(order.subtotal), discountTotal: Number(order.discount_total),
      shippingTotal: Number(order.shipping_total), total: Number(order.grand_total), createdAt: order.created_at
    })) });
  } catch (error) { next(error); }
});

export default router;
