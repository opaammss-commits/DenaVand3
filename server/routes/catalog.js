import { Router } from 'express';
import { pool } from '../db/pool.js';

const router = Router();

function parsePayload(value) {
  if (value && typeof value === 'object') return value;
  if (typeof value === 'string') {
    try { return JSON.parse(value); } catch { return null; }
  }
  return null;
}

router.get('/products', async (req, res, next) => {
  try {
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit || '50', 10) || 50));
    const values = [];
    let where = 'WHERE is_active = 1';

    if (typeof req.query.category === 'string' && req.query.category.trim()) {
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

router.get('/products/:id', async (req, res, next) => {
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
