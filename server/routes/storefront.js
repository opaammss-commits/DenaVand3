import { Router } from 'express';
import { pool } from '../db/pool.js';

const router = Router();
const STATE_KEY = 'admin_state';
const PUBLIC_KEYS = [
  'denavand_homepage_config',
  'denavand_site_settings',
  'denavand_customize_btn',
  'denavand_trust_modal_config',
  'denavand_seo_settings',
  'denavand_seo_pages',
  'denavand_seo_redirects',
  'denavand_seo_media_alts',
  'denavand_theme_config',
  'denavand_discount_campaigns',
  'denavand_discount_settings'
];
const requestWindows = new Map();

function parseJson(value, fallback = {}) {
  if (value && typeof value === 'object') return value;
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch { return fallback; }
  }
  return fallback;
}

function normalizePhone(value) {
  if (typeof value !== 'string') return '';
  let phone = value.replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[\\s()-]/g, '');
  if (phone.startsWith('+98')) phone = '0' + phone.slice(3);
  else if (phone.startsWith('0098')) phone = '0' + phone.slice(4);
  return /^09\\d{9}$/.test(phone) ? phone : '';
}

function allowRequest(ip) {
  const now = Date.now();
  for (const [key, entry] of requestWindows) if (entry.resetAt <= now) requestWindows.delete(key);
  const current = requestWindows.get(ip);
  if (!current && requestWindows.size >= 10000) requestWindows.delete(requestWindows.keys().next().value);
  if (!current || current.resetAt <= now) {
    requestWindows.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (current.count >= 5) return false;
  current.count += 1;
  return true;
}

router.get('/storefront', async (_req, res, next) => {
  try {
    const [[products], [categories], [journal], [settingsRows]] = await Promise.all([
      pool.execute('SELECT payload FROM products WHERE is_active = 1 ORDER BY created_at DESC LIMIT 5000'),
      pool.execute('SELECT payload FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, name ASC'),
      pool.execute("SELECT payload FROM journal_items WHERE status = 'published' ORDER BY published_at DESC, created_at DESC LIMIT 1000"),
      pool.execute('SELECT setting_value FROM site_settings WHERE setting_key = ? LIMIT 1', [STATE_KEY])
    ]);
    const savedState = settingsRows.length ? parseJson(settingsRows[0].setting_value) : {};
    const settings = {};
    for (const key of PUBLIC_KEYS) {
      if (savedState[key] !== undefined) {
        settings[key] = savedState[key];
      }
    }
    if (Array.isArray(settings.denavand_discount_campaigns)) {
      settings.denavand_discount_campaigns = settings.denavand_discount_campaigns
        .filter((campaign) => !Array.isArray(campaign.eligibleCustomers) || campaign.eligibleCustomers.length === 0)
        .map((campaign) => ({ ...campaign, eligibleCustomers: [] }));
    }
    res.set('Cache-Control', 'no-store');
    res.json({
      data: {
        denavand_products: products.map((row) => parseJson(row.payload, null)).filter(Boolean),
        denavand_categories: categories.map((row) => parseJson(row.payload, null)).filter(Boolean),
        denavand_journal: journal.map((row) => parseJson(row.payload, null)).filter(Boolean),
        ...settings
      }
    });
  } catch (error) {
    next(error);
  }
});

router.post('/custom-requests', async (req, res, next) => {
  const origin = req.get('origin');
  const expectedOrigin = req.protocol + '://' + req.get('host');
  if (origin && origin !== expectedOrigin) return res.status(403).json({ error: 'INVALID_ORIGIN' });

  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  if (!allowRequest(ip)) return res.status(429).json({ error: 'REQUEST_RATE_LIMITED' });

  const body = req.body || {};
  const name = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const phone = normalizePhone(body.customerPhone);
  const details = typeof body.details === 'string' ? body.details.trim() : '';
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  const productId = typeof body.productId === 'string' ? body.productId.trim() : '';
  const isBulk = body.isBulk === true;
  const quantity = body.quantity === undefined || body.quantity === null || body.quantity === '' ? null : Number(body.quantity);

  if (name.length < 2 || name.length > 160 || !/^09\d{9}$/.test(phone) ||
      details.length < 8 || details.length > 4000 || note.length > 500 ||
      !productId || productId.length > 100 ||
      (quantity !== null && (!Number.isSafeInteger(quantity) || quantity < 2 || quantity > 100000))) {
    return res.status(400).json({ error: 'INVALID_CUSTOM_REQUEST' });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    const [products] = await connection.execute(
      'SELECT title, sku FROM products WHERE id = ? AND is_active = 1 LIMIT 1',
      [productId]
    );
    if (!products.length) return res.status(404).json({ error: 'PRODUCT_NOT_AVAILABLE' });

    const requestData = {
      productId,
      productTitle: products[0].title,
      productCode: products[0].sku || '',
      details,
      customerName: name,
      customerPhone: phone,
      note,
      isBulk,
      quantity
    };
    const [result] = await connection.execute(
      'INSERT INTO custom_requests (status, request_data) VALUES (?, ?)',
      ['new', JSON.stringify(requestData)]
    );
    const code = `${isBulk ? 'BLK' : 'CST'}-${String(result.insertId).padStart(6, '0')}`;
    requestData.code = code;
    await connection.execute('UPDATE custom_requests SET request_data = ? WHERE id = ?', [JSON.stringify(requestData), result.insertId]);
    res.status(201).set('Cache-Control', 'no-store').json({
      data: { id: String(result.insertId), code }
    });
  } catch (error) {
    next(error);
  } finally {
    connection?.release();
  }
});

export default router;
