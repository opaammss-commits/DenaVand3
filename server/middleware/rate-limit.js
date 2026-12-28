import { createHmac } from 'node:crypto';
import mysql from 'mysql2';
import { RateLimiterMySQL } from 'rate-limiter-flexible';
import { getDatabaseConfig } from '../db/config.js';

const RATE_LIMIT_TABLE = 'rate_limiter_flexible';
const RATE_LIMIT_KEY_PREFIX = 'denavand';
const rateLimitPool = mysql.createPool(getDatabaseConfig({ connectionLimit: 2 }));
const limiterRegistry = new Map();
let cleanupCounter = 0;

const databaseName = process.env.DB_NAME || '';
if (!/^[A-Za-z0-9_$-]{1,64}$/.test(databaseName)) {
  throw new Error('DB_NAME must be a valid MySQL database identifier for rate limiting.');
}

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

function createStoredLimiter(name, rule) {
  const limiter = new RateLimiterMySQL({
    storeClient: rateLimitPool,
    storeType: 'pool',
    dbName: databaseName,
    tableName: RATE_LIMIT_TABLE,
    keyPrefix: RATE_LIMIT_KEY_PREFIX,
    points: rule.max,
    duration: Math.max(1, Math.ceil(rule.windowMs / 1000)),
    tableCreated: true,
    clearExpiredByTimeout: false
  });
  limiterRegistry.set(name + ':' + rule.id, limiter);
  return limiter;
}

export function createRateLimiter({ name, rules, errorCode = 'RATE_LIMITED' }) {
  if (!/^[a-z0-9-]{3,64}$/.test(name) || !Array.isArray(rules) || !rules.length) {
    throw new TypeError('Invalid rate limiter configuration');
  }

  const configuredRules = rules.map(rule => {
    if (!rule || !/^[a-z0-9-]{1,64}$/.test(rule.id) ||
        !Number.isSafeInteger(rule.max) || rule.max < 1 ||
        !Number.isFinite(rule.windowMs) || rule.windowMs < 1000 ||
        typeof rule.key !== 'function') {
      throw new TypeError('Invalid rate limiter rule');
    }
    return { rule, limiter: createStoredLimiter(name, rule) };
  });

  return async function databaseRateLimit(req, res, next) {
    const counters = [];
    const nowSeconds = Math.floor(Date.now() / 1000);

    for (const { rule, limiter } of configuredRules) {
      let key;
      try {
        key = rule.key(req);
      } catch (error) {
        return next(error);
      }
      if (typeof key !== 'string' || !key) continue;

      try {
        // Only the HMAC digest is passed to the store; raw IPs, phone numbers and IDs
        // are never persisted in the rate-limit table.
        req.rateLimitKey = bucketHash(name, rule.id, key);
        const result = await limiter.consume(req.rateLimitKey);
        counters.push({
          max: rule.max,
          count: result.consumedPoints,
          resetAt: Math.ceil((Date.now() + Math.max(0, result.msBeforeNext)) / 1000)
        });
      } catch (error) {
        if (error instanceof Error) return next(error);

        const retryMs = Math.max(1000, Number(error?.msBeforeNext) || 1000);
        counters.push({
          max: rule.max,
          count: Number(error?.consumedPoints) || rule.max + 1,
          resetAt: Math.ceil((Date.now() + retryMs) / 1000)
        });
        setRateHeaders(res, counters, nowSeconds);
        res.set('Retry-After', String(Math.max(1, Math.ceil(retryMs / 1000))));
        return res.status(429).json({ error: errorCode });
      } finally {
        delete req.rateLimitKey;
      }
    }

    if (counters.length) setRateHeaders(res, counters, nowSeconds);

    cleanupCounter += 1;
    if (cleanupCounter % 500 === 0 && configuredRules.length) {
      configuredRules[0].limiter.clearExpired(Date.now() - 60 * 60 * 1000).catch(() => {});
    }
    return next();
  };
}

export async function clearRateLimit(name, ruleId, key) {
  if (typeof key !== 'string' || !key) return;
  const limiter = limiterRegistry.get(name + ':' + ruleId);
  if (!limiter) return;
  await limiter.delete(bucketHash(name, ruleId, key));
}

export function closeRateLimitPool() {
  return new Promise((resolve, reject) => {
    rateLimitPool.end(error => error ? reject(error) : resolve());
  });
}
