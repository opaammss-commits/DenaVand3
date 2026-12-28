import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAdmin, requireAdminCsrf, requireAdminPermission } from '../auth/admin-auth.js';
import { createRateLimitOptions, getClientIp } from '../middleware/rate-limit.js';

const router = Router();
const adminStateReadRateLimit = rateLimit(createRateLimitOptions({
  name: 'admin-state-read',
  rule: { id: 'ip', max: 120, windowMs: 60 * 1000, key: getClientIp },
  errorCode: 'ADMIN_READ_RATE_LIMITED'
}));
const adminStateWriteRateLimit = rateLimit(createRateLimitOptions({
  name: 'admin-state-write',
  rule: { id: 'ip', max: 30, windowMs: 60 * 1000, key: getClientIp },
  errorCode: 'ADMIN_WRITE_RATE_LIMITED'
}));
const STATE_KEY = 'admin_state';
const MAX_STATE_BYTES = 5 * 1024 * 1024;
const ALLOWED_KEYS = new Set([
  'denavand_products', 'denavand_categories', 'denavand_journal', 'denavand_orders',
  'denavand_coupons', 'denavand_discount_campaigns', 'denavand_discount_settings',
  'denavand_discount_usage_log', 'denavand_applied_coupons', 'denavand_homepage_config', 'denavand_site_settings',
  'denavand_customize_btn', 'denavand_custom_requests', 'denavand_deleted_custom_requests', 'denavand_trust_modal_config',
  'denavand_seo_settings', 'denavand_seo_pages', 'denavand_seo_redirects',
  'denavand_seo_media_alts', 'denavand_theme_config'
]);

function parseJson(value, fallback = {}) {
  if (value && typeof value === 'object') return value;
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch { return fallback; }
  }
  return fallback;
}

function cleanSlug(value, fallback) {
  const slug = String(value || fallback).trim().toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 190);
  return slug || fallback;
}

async function loadState(connection) {
  const [settings] = await connection.execute('SELECT setting_value FROM site_settings WHERE setting_key = ? LIMIT 1', [STATE_KEY]);
  const state = settings.length ? parseJson(settings[0].setting_value) : {};
  const [products] = await connection.execute('SELECT payload FROM products WHERE is_active = 1 ORDER BY created_at DESC');
  const [categories] = await connection.execute('SELECT payload FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, name ASC');
  const [journalRows] = await connection.execute('SELECT payload FROM journal_items ORDER BY created_at DESC');
  const [orders] = await connection.execute(
    'SELECT order_number, status, grand_total, customer_snapshot, shipping_snapshot, created_at FROM orders ORDER BY created_at DESC LIMIT 500'
  );
  const [customRows] = await connection.execute('SELECT id, status, request_data, created_at FROM custom_requests ORDER BY created_at DESC LIMIT 500');
  const [customers] = await connection.execute(
    `SELECT c.id, c.name, c.email, c.phone, c.created_at,
      COUNT(o.id) AS orders_count, COALESCE(SUM(o.grand_total), 0) AS spent,
      (SELECT a.city FROM customer_addresses a WHERE a.customer_id=c.id AND a.is_default=1 LIMIT 1) AS city
     FROM customers c LEFT JOIN orders o ON o.customer_id=c.id
     GROUP BY c.id ORDER BY c.created_at DESC LIMIT 500`
  );
  state.denavand_products = products.map((row) => parseJson(row.payload, null)).filter(Boolean);
  state.denavand_categories = categories.map((row) => parseJson(row.payload, null)).filter(Boolean);
  state.denavand_journal = journalRows.map((row) => parseJson(row.payload, null)).filter(Boolean);
  state.denavand_orders = orders.map((row) => {
    const customer = parseJson(row.customer_snapshot, {});
    const shipping = parseJson(row.shipping_snapshot, {});
    const labels = {
      processing: ['در حال آماده‌سازی', 'warning'],
      shipped: ['ارسال شده', 'info'],
      delivered: ['تحویل شده', 'success'],
      cancelled: ['لغو شده', 'error']
    };
    const [status, statusKey] = labels[row.status] || ['در انتظار پرداخت', 'info'];
    return {
      id: row.order_number,
      customer: customer.name || customer.fullName || 'مشتری',
      phone: customer.phone || shipping.phone || '',
      city: shipping.city || '',
      total: Number(row.grand_total || 0),
      status,
      statusCode: row.status,
      statusKey,
      date: row.created_at ? new Date(row.created_at).toISOString().slice(0, 10) : ''
    };
  });
  state.denavand_custom_requests = customRows.map((row) => ({
    ...parseJson(row.request_data, {}),
    id: String(row.id),
    status: row.status,
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : '',
    date: row.created_at ? new Date(row.created_at).toLocaleDateString('fa-IR') : ''
  }));
  state.denavand_discount_campaigns = state.denavand_discount_campaigns || [];
  state.denavand_customers = customers.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email || '',
    city: row.city || '—',
    orders: Number(row.orders_count || 0),
    spent: Number(row.spent || 0),
    joined: row.created_at ? new Date(row.created_at).toISOString().slice(0, 10) : ''
  }));
  state.denavand_coupons = state.denavand_coupons || [];
  state.denavand_custom_requests = state.denavand_custom_requests || [];
  return state;
}

async function saveCatalog(connection, state) {
  const categories = Array.isArray(state.denavand_categories) ? state.denavand_categories : [];
  const products = Array.isArray(state.denavand_products) ? state.denavand_products : [];
  if (categories.length > 500 || products.length > 5000) {
    throw Object.assign(new Error('Catalog size limit exceeded'), { status: 400 });
  }
  const categoryIdsSeen = new Set();
  const categorySlugs = new Set();

  for (let i = 0; i < categories.length; i += 1) {
    const c = categories[i];
    if (!c || !c.id || !c.name) throw Object.assign(new Error('Invalid category payload'), { status: 400 });
    const id = String(c.id);
    const slug = cleanSlug(c.slug || c.id, `category-${i + 1}`);
    if (id.length > 100 || String(c.name).length > 255 || categoryIdsSeen.has(id) || categorySlugs.has(slug)) {
      throw Object.assign(new Error('Duplicate or invalid category'), { status: 400 });
    }
    categoryIdsSeen.add(id);
    categorySlugs.add(slug);
    await connection.execute(
      `INSERT INTO categories (id, slug, name, parent_id, sort_order, is_active, payload)
       VALUES (?, ?, ?, NULL, ?, ?, ?)
       ON DUPLICATE KEY UPDATE slug=VALUES(slug), name=VALUES(name), parent_id=NULL,
       sort_order=VALUES(sort_order), is_active=VALUES(is_active), payload=VALUES(payload)`,
      [String(c.id), slug, String(c.name).slice(0,255),
        Number.isFinite(Number(c.order ?? c.sortOrder ?? c.sort_order)) ? Number(c.order ?? c.sortOrder ?? c.sort_order) : i,
        c.active === false ? 0 : 1, JSON.stringify(c)]
    );
  }

  for (const category of categories) {
    const parentId = category.parentId || category.parent_id || null;
    if (parentId && categories.some((candidate) => String(candidate.id) === String(parentId))) {
      await connection.execute('UPDATE categories SET parent_id = ? WHERE id = ?', [String(parentId), String(category.id)]);
    }
  }

  const productIdsSeen = new Set();
  const productSlugsSeen = new Set();
  const productSkusSeen = new Set();
  for (let i = 0; i < products.length; i += 1) {
    const p = products[i];
    if (!p || !p.id || !p.title) throw Object.assign(new Error('Invalid product payload'), { status: 400 });
    const id = String(p.id);
    const slug = cleanSlug(p.slug || p.code || p.id, `product-${i + 1}`);
    const sku = p.code ? String(p.code) : null;
    if (id.length > 100 || String(p.title).length > 255 || (sku && sku.length > 100) ||
        productIdsSeen.has(id) || productSlugsSeen.has(slug) || (sku && productSkusSeen.has(sku))) {
      throw Object.assign(new Error('Duplicate or invalid product'), { status: 400 });
    }
    productIdsSeen.add(id);
    productSlugsSeen.add(slug);
    if (sku) productSkusSeen.add(sku);
    const categoryRef = p.category || p.categoryId;
    const category = categories.find((c) => c.slug === categoryRef || c.id === categoryRef);
    if (categoryRef && !category) throw Object.assign(new Error('Unknown product category'), { status: 400 });
    const categoryId = category?.id || null;
    const price = Number(p.price);
    const stock = Number(p.stock);
    if (!Number.isSafeInteger(price) || price < 0 || price > 9000000000000) {
      throw Object.assign(new Error('Invalid product price'), { status: 400 });
    }
    if (!Number.isSafeInteger(stock) || stock < 0 || stock > 10000000) {
      throw Object.assign(new Error('Invalid product stock'), { status: 400 });
    }
    await connection.execute(
      `INSERT INTO products (id, sku, slug, title, category_id, price, stock, is_active, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE sku=VALUES(sku), slug=VALUES(slug), title=VALUES(title),
       category_id=VALUES(category_id), price=VALUES(price), stock=VALUES(stock),
       is_active=VALUES(is_active), payload=VALUES(payload)`,
      [id, sku, slug, String(p.title).slice(0,255),
        categoryId, price, stock, p.available === false ? 0 : 1, JSON.stringify(p)]
    );
  }

  const productIds = products.map((p) => String(p.id));
  if (productIds.length) {
    const placeholders = productIds.map(() => '?').join(',');
    await connection.execute(`UPDATE products SET is_active=0 WHERE id NOT IN (${placeholders})`, productIds);
  } else {
    await connection.execute('UPDATE products SET is_active=0');
  }
  const categoryIds = categories.map((c) => String(c.id));
  if (categoryIds.length) {
    const placeholders = categoryIds.map(() => '?').join(',');
    await connection.execute(`UPDATE categories SET is_active=0 WHERE id NOT IN (${placeholders})`, categoryIds);
  } else {
    await connection.execute('UPDATE categories SET is_active=0');
  }
}

router.get('/state', adminStateReadRateLimit, requireAdmin, requireAdminPermission('admin:state:read'), async (_req, res, next) => {
  try {
    const state = await loadState(pool);
    res.set('Cache-Control', 'no-store');
    res.json({ data: state });
  } catch (error) { next(error); }
});

router.put('/state', adminStateWriteRateLimit, requireAdmin, requireAdminPermission('admin:state:write'), requireAdminCsrf, async (req, res, next) => {
  const serialized = JSON.stringify(req.body?.data);
  if (!req.body?.data || typeof req.body.data !== 'object' || Array.isArray(req.body.data) ||
      Buffer.byteLength(serialized || '') > MAX_STATE_BYTES) {
    return res.status(400).json({ error: 'INVALID_ADMIN_STATE' });
  }
  const unknown = Object.keys(req.body.data).filter((key) => !ALLOWED_KEYS.has(key) && key !== 'denavand_customers');
  if (unknown.length) return res.status(400).json({ error: 'UNKNOWN_ADMIN_STATE_KEY' });

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    if (Array.isArray(req.body.data.denavand_products) && Array.isArray(req.body.data.denavand_categories)) {
      await saveCatalog(connection, req.body.data);
    }
    if (Array.isArray(req.body.data.denavand_journal)) {
      if (req.body.data.denavand_journal.length > 1000) throw Object.assign(new Error('Journal size limit exceeded'), { status: 400 });
      const articleIds = new Set();
      const articleSlugs = new Set();
      for (const article of req.body.data.denavand_journal) {
        if (!article?.id || !article?.title) throw Object.assign(new Error('Invalid article payload'), { status: 400 });
        const id = String(article.id);
        const slug = cleanSlug(article.slug || article.id, String(article.id));
        if (id.length > 100 || String(article.title).length > 255 || articleIds.has(id) || articleSlugs.has(slug)) {
          throw Object.assign(new Error('Duplicate or invalid article'), { status: 400 });
        }
        articleIds.add(id);
        articleSlugs.add(slug);
        const status = article.status === 'draft' ? 'draft' : 'published';
        await connection.execute(
          `INSERT INTO journal_items (id, slug, title, status, published_at, payload) VALUES (?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE slug=VALUES(slug), title=VALUES(title), status=VALUES(status), payload=VALUES(payload)`,
          [id, slug, String(article.title).slice(0, 255), status, status === 'published' ? new Date() : null, JSON.stringify(article)]
        );
      }
      if (articleIds.size) {
        const placeholders = [...articleIds].map(() => '?').join(',');
        await connection.execute(`DELETE FROM journal_items WHERE id NOT IN (${placeholders})`, [...articleIds]);
      } else {
        await connection.execute('DELETE FROM journal_items');
      }
    }
    if (Array.isArray(req.body.data.denavand_deleted_custom_requests)) {
      for (const id of req.body.data.denavand_deleted_custom_requests) {
        if (/^\d+$/.test(String(id))) await connection.execute('DELETE FROM custom_requests WHERE id = ?', [String(id)]);
      }
    }
    if (Array.isArray(req.body.data.denavand_orders)) {
      const statusMap = {
        'در حال آماده‌سازی': 'processing',
        'ارسال شده': 'shipped',
        'تحویل شده': 'delivered',
        'لغو شده': 'cancelled'
      };
      for (const order of req.body.data.denavand_orders) {
        const status = statusMap[order?.status];
        if (!status || !order?.id) continue;
        const [currentRows] = await connection.execute(
          'SELECT id, status, stock_reserved_at, stock_released_at FROM orders WHERE order_number=? FOR UPDATE',
          [String(order.id)]
        );
        if (!currentRows.length || currentRows[0].status === status) continue;
        const current = currentRows[0];
        const transitions = {
          pending: new Set(['processing', 'cancelled']),
          processing: new Set(['shipped', 'cancelled']),
          shipped: new Set(['delivered']),
          delivered: new Set(),
          cancelled: new Set()
        };
        if (!(transitions[current.status] || new Set()).has(status)) {
          throw Object.assign(new Error('Invalid order status transition'), { status: 409, publicCode: 'INVALID_ORDER_STATUS_TRANSITION' });
        }
        if (status === 'cancelled' && current.stock_reserved_at && !current.stock_released_at) {
          const [items] = await connection.execute(
            'SELECT product_id, quantity FROM order_items WHERE order_id=? AND product_id IS NOT NULL',
            [current.id]
          );
          for (const item of items) {
            await connection.execute('UPDATE products SET stock=stock+? WHERE id=?', [item.quantity, item.product_id]);
            await connection.execute("UPDATE products SET payload=JSON_SET(payload, '$.stock', stock) WHERE id=?", [item.product_id]);
          }
          await connection.execute('UPDATE orders SET stock_released_at=UTC_TIMESTAMP() WHERE id=?', [current.id]);
        }
        await connection.execute('UPDATE orders SET status = ? WHERE order_number = ?', [status, String(order.id)]);
      }
    }
    await connection.execute(
      `INSERT INTO site_settings (setting_key, setting_value) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)`,
      [STATE_KEY, JSON.stringify(Object.fromEntries(Object.entries(req.body.data).filter(([key]) => !['denavand_products', 'denavand_categories', 'denavand_journal', 'denavand_orders', 'denavand_customers', 'denavand_custom_requests', 'denavand_deleted_custom_requests'].includes(key))))]
    );
    await connection.commit();
    res.set('Cache-Control', 'no-store');
    res.json({ saved: true });
  } catch (error) {
    if (connection) {
      try { await connection.rollback(); } catch { /* Preserve the original failure. */ }
    }
    next(error);
  } finally {
    connection?.release();
  }
});

export default router;
