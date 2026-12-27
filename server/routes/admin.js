import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAdmin, requireAdminCsrf } from '../auth/admin-auth.js';

const router = Router();
const STATE_KEY = 'admin_state';
const MAX_STATE_BYTES = 900 * 1024;
const ALLOWED_KEYS = new Set([
  'denavand_products', 'denavand_categories', 'denavand_journal', 'denavand_orders',
  'denavand_coupons', 'denavand_discount_campaigns', 'denavand_discount_settings',
  'denavand_discount_usage_log', 'denavand_homepage_config', 'denavand_site_settings',
  'denavand_customize_btn', 'denavand_custom_requests', 'denavand_trust_modal_config',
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
  const [products] = await connection.execute('SELECT payload FROM products ORDER BY created_at DESC');
  const [categories] = await connection.execute('SELECT payload FROM categories ORDER BY sort_order ASC, name ASC');
  state.denavand_products = products.map((row) => parseJson(row.payload, null)).filter(Boolean);
  state.denavand_categories = categories.map((row) => parseJson(row.payload, null)).filter(Boolean);
  return state;
}

async function saveCatalog(connection, state) {
  const categories = Array.isArray(state.denavand_categories) ? state.denavand_categories : [];
  const products = Array.isArray(state.denavand_products) ? state.denavand_products : [];

  for (let i = 0; i < categories.length; i += 1) {
    const c = categories[i];
    if (!c || !c.id || !c.name) throw Object.assign(new Error('Invalid category payload'), { status: 400 });
    const slug = cleanSlug(c.slug || c.id, `category-${i + 1}`);
    await connection.execute(
      `INSERT INTO categories (id, slug, name, parent_id, sort_order, is_active, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE slug=VALUES(slug), name=VALUES(name), parent_id=VALUES(parent_id),
       sort_order=VALUES(sort_order), is_active=VALUES(is_active), payload=VALUES(payload)`,
      [String(c.id), slug, String(c.name).slice(0,255), c.parentId || c.parent_id || null,
        Number.isFinite(Number(c.sortOrder ?? c.sort_order)) ? Number(c.sortOrder ?? c.sort_order) : i,
        c.active === false ? 0 : 1, JSON.stringify(c)]
    );
  }

  for (let i = 0; i < products.length; i += 1) {
    const p = products[i];
    if (!p || !p.id || !p.title) throw Object.assign(new Error('Invalid product payload'), { status: 400 });
    const slug = cleanSlug(p.slug || p.code || p.id, `product-${i + 1}`);
    const category = categories.find((c) => c.slug === p.category || c.id === p.category || c.id === p.categoryId);
    const categoryId = category?.id || null;
    const price = Math.max(0, Math.trunc(Number(p.price) || 0));
    const stock = Math.max(0, Math.trunc(Number(p.stock) || 0));
    await connection.execute(
      `INSERT INTO products (id, sku, slug, title, category_id, price, stock, is_active, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE sku=VALUES(sku), slug=VALUES(slug), title=VALUES(title),
       category_id=VALUES(category_id), price=VALUES(price), stock=VALUES(stock),
       is_active=VALUES(is_active), payload=VALUES(payload)`,
      [String(p.id), p.code ? String(p.code).slice(0,100) : null, slug, String(p.title).slice(0,255),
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

router.get('/state', requireAdmin, async (_req, res, next) => {
  try {
    const state = await loadState(pool);
    res.set('Cache-Control', 'no-store');
    res.json({ data: state });
  } catch (error) { next(error); }
});

router.put('/state', requireAdmin, requireAdminCsrf, async (req, res, next) => {
  const serialized = JSON.stringify(req.body?.data);
  if (!req.body?.data || typeof req.body.data !== 'object' || Array.isArray(req.body.data) ||
      Buffer.byteLength(serialized || '') > MAX_STATE_BYTES) {
    return res.status(400).json({ error: 'INVALID_ADMIN_STATE' });
  }
  const unknown = Object.keys(req.body.data).filter((key) => !ALLOWED_KEYS.has(key));
  if (unknown.length) return res.status(400).json({ error: 'UNKNOWN_ADMIN_STATE_KEY' });

  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await saveCatalog(connection, req.body.data);
    await connection.execute(
      `INSERT INTO site_settings (setting_key, setting_value) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)`,
      [STATE_KEY, JSON.stringify(req.body.data)]
    );
    await connection.commit();
    res.set('Cache-Control', 'no-store');
    res.json({ saved: true });
  } catch (error) {
    await connection.rollback();
    next(error);
  } finally {
    connection.release();
  }
});

export default router;
