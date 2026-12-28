import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { createRateLimitOptions, getClientIp } from '../middleware/rate-limit.js';

const router = Router();
const publicCatalogRateLimit = rateLimit(createRateLimitOptions({
  name: 'public-catalog-read',
  rule: { id: 'ip', max: 120, windowMs: 60 * 1000, key: getClientIp },
  errorCode: 'PUBLIC_READ_RATE_LIMITED'
}));
router.use(publicCatalogRateLimit);

function parsePayload(value) {
  if (value && typeof value === 'object') return value;
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch { return null; }
  }
  return null;
}

router.get('/products', async (req, res, next) => {
  try {
    const rawLimit = req.query.limit === undefined ? '50' : req.query.limit;
    if (typeof rawLimit !== 'string' || !/^\d{1,3}$/.test(rawLimit)) {
      return res.status(400).json({ error: 'INVALID_PRODUCT_LIMIT' });
    }
    const parsedLimit = Number(rawLimit);
    if (!Number.isSafeInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
      return res.status(400).json({ error: 'INVALID_PRODUCT_LIMIT' });
    }
    const limit = parsedLimit;
    const values = [];
    let where = 'WHERE is_active = 1';

    if (req.query.category !== undefined) {
      if (typeof req.query.category !== 'string' || !req.query.category.trim() || req.query.category.length > 100) {
        return res.status(400).json({ error: 'INVALID_CATEGORY_FILTER' });
      }
      where += ' AND category_id = ?';
      values.push(req.query.category.trim());
    }

    values.push(limit);
    const [rows] = await pool.execute(
      `SELECT payload FROM products ${where} ORDER BY created_at DESC LIMIT ?`,
      values
    );
    res.json({ data: rows.map((row) => parsePayload(row.payload)).filter(Boolean) });
  } catch (error) {
    next(error);
  }
});

router.get('/products/:id', (req, res, next) => { if (!/^[A-Za-z0-9_-]{1,100}$/.test(req.params.id)) return res.status(400).json({ error: 'INVALID_PRODUCT_ID' }); next(); }, async (req, res, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT payload FROM products WHERE id = ? AND is_active = 1 LIMIT 1',
      [req.params.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'PRODUCT_NOT_FOUND' });
    return res.json({ data: parsePayload(rows[0].payload) });
  } catch (error) {
    return next(error);
  }
});

router.get('/categories', async (_req, res, next) => {
  try {
    const [rows] = await pool.execute(
      'SELECT payload FROM categories WHERE is_active = 1 ORDER BY sort_order ASC, name ASC'
    );
    res.json({ data: rows.map((row) => parsePayload(row.payload)).filter(Boolean) });
  } catch (error) {
    next(error);
  }
});

router.get('/journal', async (_req, res, next) => {
  try {
    const [rows] = await pool.execute(
      "SELECT payload FROM journal_items WHERE status = 'published' ORDER BY published_at DESC, created_at DESC"
    );
    res.json({ data: rows.map((row) => parsePayload(row.payload)).filter(Boolean) });
  } catch (error) {
    next(error);
  }
});

export default router;
