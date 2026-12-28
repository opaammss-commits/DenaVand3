import { createHmac } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { pool } from '../db/pool.js';

const limiterRegistry = new Map();
let cleanupCounter = 0;

export function getClientIp(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function bucketHash(name, ruleId, key) {
  const secret = process.env.ADMIN_SESSION_SECRET || '';
  if (secret.length < 48) throw new Error('ADMIN_SESSION_SECRET must contain at least 48 characters for rate-limit key hashing.');
  return createHmac('sha256', secret).update(name + ':' + ruleId + ':' + key).digest('hex');
}

class MySqlRateLimitStore {
  constructor(name, rule) {
    this.name = name;
    this.rule = rule;
    this.windowMs = rule.windowMs;
  }

  init(options) {
    this.windowMs = options.windowMs;
  }

  getWindow() {
    const nowSeconds = Math.floor(Date.now() / 1000);
    const windowSeconds = Math.max(1, Math.ceil(this.windowMs / 1000));
    const windowStart = Math.floor(nowSeconds / windowSeconds) * windowSeconds;
    return { nowSeconds, windowStart, resetAt: windowStart + windowSeconds };
  }

  async increment(key) {
    const bucketKey = bucketHash(this.name, this.rule.id, key);
    const { nowSeconds, windowStart, resetAt } = this.getWindow();
    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();
      await connection.execute(
        `INSERT INTO api_rate_limits (bucket_key, window_started_at, request_count, expires_at)
         VALUES (?, ?, 1, ?)
         ON DUPLICATE KEY UPDATE
           request_count = IF(window_started_at = ?, request_count + 1, 1),
           expires_at = ?,
           window_started_at = ?`,
        [bucketKey, windowStart, resetAt, windowStart, resetAt, windowStart]
      );
      const [rows] = await connection.execute(
        'SELECT request_count FROM api_rate_limits WHERE bucket_key = ? FOR UPDATE',
        [bucketKey]
      );
      const totalHits = Number(rows[0]?.request_count || 0);
      await connection.commit();

      cleanupCounter += 1;
      if (cleanupCounter % 500 === 0) {
        pool.execute('DELETE FROM api_rate_limits WHERE expires_at < ? LIMIT 500', [nowSeconds]).catch(() => {});
      }

      return { totalHits, resetTime: new Date(resetAt * 1000) };
    } catch (error) {
      try { await connection.rollback(); } catch { /* Preserve the original store error. */ }
      throw error;
    } finally {
      connection.release();
    }
  }

  async decrement(key) {
    const bucketKey = bucketHash(this.name, this.rule.id, key);
    const { nowSeconds, windowStart } = this.getWindow();
    await pool.execute(
      'UPDATE api_rate_limits SET request_count = GREATEST(request_count - 1, 0) WHERE bucket_key = ? AND window_started_at = ? AND expires_at > ?',
      [bucketKey, windowStart, nowSeconds]
    );
  }

  async resetKey(key) {
    const bucketKey = bucketHash(this.name, this.rule.id, key);
    await pool.execute('DELETE FROM api_rate_limits WHERE bucket_key = ?', [bucketKey]);
  }

  async resetAll() {
    await pool.execute('DELETE FROM api_rate_limits');
  }
}

export function createRateLimiter({ name, rules, errorCode = 'RATE_LIMITED' }) {
  if (!/^[a-z0-9-]{3,64}$/.test(name) || !Array.isArray(rules) || !rules.length) {
    throw new TypeError('Invalid rate limiter configuration');
  }

  const middlewares = rules.map(rule => {
    if (!rule || !/^[a-z0-9-]{1,64}$/.test(rule.id) ||
        !Number.isSafeInteger(rule.max) || rule.max < 1 ||
        !Number.isFinite(rule.windowMs) || rule.windowMs < 1000 ||
        typeof rule.key !== 'function') {
      throw new TypeError('Invalid rate limiter rule');
    }

    const store = new MySqlRateLimitStore(name, rule);
    limiterRegistry.set(name + ':' + rule.id, store);

    return rateLimit({
      windowMs: rule.windowMs,
      limit: rule.max,
      store,
      keyGenerator: req => rule.key(req),
      skip: req => {
        const key = rule.key(req);
        return typeof key !== 'string' || key.length === 0;
      },
      standardHeaders: 'draft-6',
      legacyHeaders: true,
      validate: { keyGeneratorIpFallback: false },
      passOnStoreError: false,
      handler: (_req, res) => res.status(429).json({ error: errorCode })
    });
  });
  return middlewares.length === 1 ? middlewares[0] : middlewares;
}

export async function clearRateLimit(name, ruleId, key) {
  if (typeof key !== 'string' || !key) return;
  const store = limiterRegistry.get(name + ':' + ruleId);
  if (!store) return;
  await store.resetKey(key);
}
