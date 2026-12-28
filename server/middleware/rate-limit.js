import { createHmac } from 'node:crypto';
import { pool } from '../db/pool.js';

let cleanupCounter = 0;

export function getClientIp(req) {
  return req.ip || req.socket?.remoteAddress || 'unknown';
}

function bucketHash(name, ruleId, key) {
  const secret = process.env.ADMIN_SESSION_SECRET || '';
  if (secret.length < 48) throw new Error('ADMIN_SESSION_SECRET must contain at least 48 characters for rate-limit key hashing.');
  return createHmac('sha256', secret).update(name + ':' + ruleId + ':' + key).digest('hex');
}

function setRateHeaders(res, counters, nowSeconds) {
  if (!counters.length) return;
  const limit = Math.min(...counters.map(item => item.max));
  const remaining = Math.max(0, Math.min(...counters.map(item => item.max - item.count)));
  const reset = Math.max(0, Math.min(...counters.map(item => item.resetAt)) - nowSeconds);
  res.set({
    'RateLimit-Limit': String(limit),
    'RateLimit-Remaining': String(remaining),
    'RateLimit-Reset': String(reset),
    'X-RateLimit-Limit': String(limit),
    'X-RateLimit-Remaining': String(remaining),
    'X-RateLimit-Reset': String(reset)
  });
}

export function createRateLimiter({ name, rules, errorCode = 'RATE_LIMITED' }) {
  if (!/^[a-z0-9-]{3,64}$/.test(name) || !Array.isArray(rules) || !rules.length) {
    throw new TypeError('Invalid rate limiter configuration');
  }

  return async function databaseRateLimit(req, res, next) {
    const nowSeconds = Math.floor(Date.now() / 1000);
    let buckets;
    try {
      buckets = rules.map(rule => {
      const key = rule.key(req);
      if (typeof key !== 'string' || !key) return null;
      const windowSeconds = Math.max(1, Math.ceil(rule.windowMs / 1000));
      const windowStart = Math.floor(nowSeconds / windowSeconds) * windowSeconds;
      return {
        id: rule.id,
        max: rule.max,
        bucketKey: bucketHash(name, rule.id, key),
        windowStart,
        resetAt: windowStart + windowSeconds
      };
      }).filter(Boolean);
    } catch (error) {
      return next(error);
    }

    if (!buckets.length) return next();

    let connection;
    try {
      connection = await pool.getConnection();
      await connection.beginTransaction();
      const counters = [];
      let exceeded = null;

      for (const bucket of buckets) {
        await connection.execute(
          `INSERT INTO api_rate_limits (bucket_key, window_started_at, request_count, expires_at)
           VALUES (?, ?, 1, ?)
           ON DUPLICATE KEY UPDATE
             request_count = IF(window_started_at = ?, request_count + 1, 1),
             expires_at = ?,
             window_started_at = ?`,
          [bucket.bucketKey, bucket.windowStart, bucket.resetAt,
            bucket.windowStart, bucket.resetAt, bucket.windowStart]
        );
        const [rows] = await connection.execute(
          'SELECT request_count FROM api_rate_limits WHERE bucket_key = ? FOR UPDATE',
          [bucket.bucketKey]
        );
        const count = Number(rows[0]?.request_count || 0);
        const counter = { ...bucket, count };
        counters.push(counter);
        if (count > bucket.max && !exceeded) exceeded = counter;
      }

      if (exceeded) {
        await connection.commit();
        const retryAfter = Math.max(1, exceeded.resetAt - nowSeconds);
        setRateHeaders(res, counters, nowSeconds);
        res.set('Retry-After', String(retryAfter));
        return res.status(429).json({ error: errorCode });
      }

      await connection.commit();
      setRateHeaders(res, counters, nowSeconds);

      cleanupCounter += 1;
      if (cleanupCounter % 500 === 0) {
        await connection.execute(
          'DELETE FROM api_rate_limits WHERE expires_at < ? LIMIT 500',
          [nowSeconds]
        ).catch(() => {});
      }
      return next();
    } catch (error) {
      if (connection) {
        try { await connection.rollback(); } catch { /* Preserve the original error. */ }
      }
      return next(error);
    } finally {
      connection?.release();
    }
  };
}

export async function clearRateLimit(name, ruleId, key) {
  if (typeof key !== 'string' || !key) return;
  await pool.execute(
    'DELETE FROM api_rate_limits WHERE bucket_key = ?',
    [bucketHash(name, ruleId, key)]
  );
}
