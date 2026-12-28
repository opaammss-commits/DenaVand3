import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import { pool } from '../db/pool.js';
import { createRateLimitOptions, getClientIp } from '../middleware/rate-limit.js';

const router = Router();
const healthRateLimit = rateLimit(createRateLimitOptions({
  name: 'health-read',
  rule: { id: 'ip', max: 120, windowMs: 60 * 1000, key: getClientIp },
  errorCode: 'PUBLIC_READ_RATE_LIMITED'
}));

router.get('/', healthRateLimit, async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({
      status: 'ok',
      service: 'denavand-api',
      database: 'connected',
      timestamp: new Date().toISOString()
    });
  } catch {
    res.status(503).json({
      status: 'degraded',
      service: 'denavand-api',
      database: 'unavailable'
    });
  }
});

export default router;
